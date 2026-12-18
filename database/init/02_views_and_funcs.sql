-- ============================================================================
-- 02_VIEWS_AND_FUNCS.SQL - VISTAS CALCULADAS (3FN) Y TRANSACCIONES ACID
-- Proyecto: Tienda Digital Comunidad Kasaychi - Inti Churi
-- ============================================================================

SET client_encoding = 'UTF8';

-- ============================================================================
-- 1. VISTA DE CATÁLOGO Y "MÁS VENDIDOS" (Cero redundancia física)
-- Calcula al vuelo: precio mínimo ("Desde"), stock total, disponibilidad
-- y unidades vendidas reales en órdenes confirmadas/entregadas.
-- ============================================================================
CREATE OR REPLACE VIEW vw_catalog_products AS
WITH sales_by_variant AS (
  SELECT
    oi.variant_id,
    SUM(oi.quantity) AS units_sold
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  WHERE o.status IN ('confirmed', 'delivered')
  GROUP BY oi.variant_id
)
SELECT
  p.id,
  p.slug,
  p.name,
  p.description,
  p.image_url,
  p.attributes,
  p.is_active,
  p.created_at,
  c.id AS category_id,
  c.slug AS category_slug,
  c.name AS category_name,
  COALESCE(MIN(pv.price) FILTER (WHERE pv.is_active = TRUE), 0.00) AS base_price,
  COALESCE(SUM(pv.stock) FILTER (WHERE pv.is_active = TRUE), 0)::INTEGER AS total_stock,
  (COALESCE(SUM(pv.stock) FILTER (WHERE pv.is_active = TRUE), 0) > 0) AS has_stock,
  COALESCE(SUM(sv.units_sold), 0)::INTEGER AS total_units_sold
FROM products p
JOIN categories c ON c.id = p.category_id
LEFT JOIN product_variants pv ON pv.product_id = p.id
LEFT JOIN sales_by_variant sv ON sv.variant_id = pv.id
GROUP BY p.id, c.id;

-- ============================================================================
-- 2. VISTA RESUMEN DE ÓRDENES PARA EL PANEL DE ADMIN
-- Calcula al vuelo subtotal de ítems y total final (subtotal + shipping_cost).
-- ============================================================================
CREATE OR REPLACE VIEW vw_orders_summary AS
SELECT
  o.id AS order_id,
  o.order_code,
  o.status,
  o.delivery_method,
  o.shipping_province,
  o.shipping_city,
  o.shipping_address,
  o.shipping_cost,
  o.notes,
  o.created_at,
  cu.id AS customer_id,
  cu.identification AS customer_identification,
  cu.full_name AS customer_full_name,
  cu.email AS customer_email,
  cu.phone AS customer_phone,
  COALESCE(SUM(oi.quantity), 0)::INTEGER AS total_items,
  COALESCE(ROUND(SUM(oi.quantity * oi.unit_price), 2), 0.00) AS subtotal,
  ROUND(COALESCE(SUM(oi.quantity * oi.unit_price), 0.00) + o.shipping_cost, 2) AS total,
  pr.id AS receipt_id,
  pr.reference_number,
  pr.transfer_date,
  pr.receipt_file_path,
  pr.reviewed_at,
  pr.review_notes,
  ad.full_name AS reviewed_by_admin
FROM orders o
JOIN customers cu ON cu.id = o.customer_id
LEFT JOIN order_items oi ON oi.order_id = o.id
LEFT JOIN payment_receipts pr ON pr.order_id = o.id
LEFT JOIN admins ad ON ad.id = pr.reviewed_by
GROUP BY o.id, cu.id, pr.id, ad.full_name;

-- ============================================================================
-- 3. FUNCIÓN TRANSACCIONAL: REGISTRAR PEDIDO + COMPROBANTE (Para API REST)
-- Ejemplo de p_items: '[{"variant_id": "uuid", "quantity": 2}]'::jsonb
-- Valida stock por cantidad, congela precios reales de BD y hace UPSERT del cliente.
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_create_order(
  p_identification VARCHAR,
  p_full_name VARCHAR,
  p_email VARCHAR,
  p_phone VARCHAR,
  p_delivery_method VARCHAR,
  p_shipping_province VARCHAR,
  p_shipping_city VARCHAR,
  p_shipping_address TEXT,
  p_notes TEXT,
  p_reference_number VARCHAR,
  p_transfer_date DATE,
  p_receipt_file_path TEXT,
  p_items JSONB
)
RETURNS TABLE (
  order_id UUID,
  order_code VARCHAR,
  subtotal NUMERIC,
  shipping_cost NUMERIC,
  total NUMERIC,
  status VARCHAR,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_customer_id UUID;
  v_order_id UUID;
  v_order_code VARCHAR;
  v_status VARCHAR;
  v_created_at TIMESTAMPTZ;
  v_subtotal NUMERIC(10, 2) := 0.00;
  v_shipping NUMERIC(10, 2) := 0.00;
  v_item JSONB;
  v_variant RECORD;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El pedido debe contener al menos un producto.';
  END IF;

  -- 1. Validar stock disponible por cantidad solicitada y sumar subtotal real
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT
      pv.id,
      pv.price,
      pv.stock,
      pv.label,
      pv.is_active AS variant_active,
      p.name AS product_name,
      p.is_active AS product_active
    INTO v_variant
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.id = (v_item->>'variant_id')::UUID;

    IF NOT FOUND OR NOT v_variant.variant_active OR NOT v_variant.product_active THEN
      RAISE EXCEPTION 'Una de las presentaciones seleccionadas no existe o no está disponible.';
    END IF;

    IF (v_item->>'quantity')::INTEGER <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida para % (%).', v_variant.product_name, v_variant.label;
    END IF;

    IF v_variant.stock < (v_item->>'quantity')::INTEGER THEN
      RAISE EXCEPTION 'Stock insuficiente para % - % (disponible: %).',
        v_variant.product_name, v_variant.label, v_variant.stock;
    END IF;

    v_subtotal := v_subtotal + ROUND(v_variant.price * (v_item->>'quantity')::INTEGER, 2);
  END LOOP;

  -- 2. Calcular tarifa de envío (Retiro en comunidad o compra >= $25 -> $0.00; caso contrario $3.50)
  IF p_delivery_method = 'pickup_community' OR v_subtotal >= 25.00 THEN
    v_shipping := 0.00;
  ELSE
    v_shipping := 3.50;
  END IF;

  -- 3. UPSERT del comprador por Cédula/RUC (evita duplicar clientes en 3FN)
  INSERT INTO customers (identification, full_name, email, phone)
  VALUES (
    TRIM(p_identification),
    TRIM(p_full_name),
    LOWER(TRIM(p_email)),
    TRIM(p_phone)
  )
  ON CONFLICT (identification) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone
  RETURNING id INTO v_customer_id;

  -- 4. Insertar cabecera de la orden
  INSERT INTO orders (
    customer_id,
    delivery_method,
    shipping_province,
    shipping_city,
    shipping_address,
    shipping_cost,
    notes
  ) VALUES (
    v_customer_id,
    p_delivery_method,
    NULLIF(TRIM(p_shipping_province), ''),
    NULLIF(TRIM(p_shipping_city), ''),
    NULLIF(TRIM(p_shipping_address), ''),
    v_shipping,
    NULLIF(TRIM(p_notes), '')
  )
  RETURNING id, orders.order_code, orders.status, orders.created_at
  INTO v_order_id, v_order_code, v_status, v_created_at;

  -- 5. Insertar ítems congelando el precio unitario vigente
  INSERT INTO order_items (order_id, variant_id, quantity, unit_price)
  SELECT
    v_order_id,
    pv.id,
    (item->>'quantity')::INTEGER,
    pv.price
  FROM jsonb_array_elements(p_items) AS item
  JOIN product_variants pv ON pv.id = (item->>'variant_id')::UUID;

  -- 6. Registrar el comprobante bancario asociado 1:1
  INSERT INTO payment_receipts (
    order_id,
    reference_number,
    transfer_date,
    receipt_file_path
  ) VALUES (
    v_order_id,
    TRIM(p_reference_number),
    p_transfer_date,
    TRIM(p_receipt_file_path)
  );

  RETURN QUERY SELECT
    v_order_id,
    v_order_code,
    v_subtotal,
    v_shipping,
    ROUND(v_subtotal + v_shipping, 2),
    v_status,
    v_created_at;
END;
$$;

-- ============================================================================
-- 4. FUNCIÓN TRANSACCIONAL: APROBAR O RECHAZAR COMPROBANTE (Panel Admin)
-- Al aprobar ('confirmed'), descuenta stock de product_variants con bloqueo FOR UPDATE.
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_review_order(
  p_order_id UUID,
  p_admin_id UUID,
  p_new_status VARCHAR,
  p_review_notes TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_current_status VARCHAR;
  v_item RECORD;
BEGIN
  IF p_new_status NOT IN ('confirmed', 'rejected', 'delivered') THEN
    RAISE EXCEPTION 'Estado de revisión no permitido: %.', p_new_status;
  END IF;

  SELECT status INTO v_current_status
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'La orden % no existe.', p_order_id;
  END IF;

  -- Si el admin aprueba una orden pendiente, descontar stock de forma atómica
  IF v_current_status = 'pending_verification' AND p_new_status = 'confirmed' THEN
    FOR v_item IN
      SELECT oi.variant_id, oi.quantity, p.name AS product_name, pv.label AS variant_label
      FROM order_items oi
      JOIN product_variants pv ON pv.id = oi.variant_id
      JOIN products p ON p.id = pv.product_id
      WHERE oi.order_id = p_order_id
    LOOP
      UPDATE product_variants
      SET stock = stock - v_item.quantity
      WHERE id = v_item.variant_id AND stock >= v_item.quantity;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock insuficiente al confirmar: % (%).',
          v_item.product_name, v_item.variant_label;
      END IF;
    END LOOP;
  END IF;

  UPDATE orders
  SET status = p_new_status
  WHERE id = p_order_id;

  UPDATE payment_receipts
  SET
    reviewed_by = p_admin_id,
    reviewed_at = CURRENT_TIMESTAMP,
    review_notes = NULLIF(TRIM(p_review_notes), '')
  WHERE order_id = p_order_id;
END;
$$;
