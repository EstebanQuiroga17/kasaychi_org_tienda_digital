import path from 'node:path';
import { query, withTransaction } from '../config/db';
import { UPLOAD_ROOT } from '../config/upload';
import type {
  CatalogProductRow,
  CreateProductInput,
  CreateVariantInput,
  OrderDetailDto,
  OrderItemDetailRow,
  OrderStatus,
  OrderSummaryDto,
  OrderSummaryRow,
  ProductCatalogDto,
  UpdateProductInput,
  UpdateVariantInput,
  VariantRow,
} from '../models';
import { AppError } from '../middlewares/error.middleware';

// ============================================================================
// GESTIÓN DE VENTAS / PEDIDOS (MÓDULO ADMIN)
// ============================================================================

function mapOrderSummary(row: OrderSummaryRow): OrderSummaryDto {
  return {
    orderId: row.order_id,
    orderCode: row.order_code,
    status: row.status,
    deliveryMethod: row.delivery_method,
    shipping: {
      province: row.shipping_province,
      city: row.shipping_city,
      address: row.shipping_address,
      cost: Number(row.shipping_cost),
    },
    notes: row.notes,
    createdAt: row.created_at,
    customer: {
      id: row.customer_id,
      identification: row.customer_identification,
      fullName: row.customer_full_name,
      email: row.customer_email,
      phone: row.customer_phone,
    },
    totals: {
      totalItems: row.total_items,
      subtotal: Number(row.subtotal),
      shippingCost: Number(row.shipping_cost),
      total: Number(row.total),
    },
    receipt: row.receipt_id
      ? {
          id: row.receipt_id,
          referenceNumber: row.reference_number,
          transferDate: row.transfer_date,
          downloadUrl: `/api/admin/orders/${row.order_id}/receipt`,
          reviewedAt: row.reviewed_at,
          reviewNotes: row.review_notes,
          reviewedByAdmin: row.reviewed_by_admin,
        }
      : null,
  };
}

export async function listOrdersAdmin(
  status?: OrderStatus
): Promise<OrderSummaryDto[]> {
  const params: unknown[] = [];
  const whereClause = status ? (params.push(status), 'WHERE status = $1') : '';

  const { rows } = await query<OrderSummaryRow>(
    `SELECT * FROM vw_orders_summary
     ${whereClause}
     ORDER BY created_at DESC`,
    params
  );

  return rows.map(mapOrderSummary);
}

export async function getOrderDetailAdmin(orderId: string): Promise<OrderDetailDto> {
  const { rows: orderRows } = await query<OrderSummaryRow>(
    `SELECT * FROM vw_orders_summary WHERE order_id = $1 LIMIT 1`,
    [orderId]
  );

  const order = orderRows[0];
  if (!order) {
    throw new AppError('Orden no encontrada.', 404);
  }

  const { rows: items } = await query<OrderItemDetailRow>(
    `SELECT
       oi.order_id,
       oi.variant_id,
       oi.quantity,
       oi.unit_price,
       pv.sku,
       pv.label AS variant_label,
       p.id AS product_id,
       p.name AS product_name,
       p.slug AS product_slug,
       p.image_url
     FROM order_items oi
     JOIN product_variants pv ON pv.id = oi.variant_id
     JOIN products p ON p.id = pv.product_id
     WHERE oi.order_id = $1`,
    [orderId]
  );

  return {
    ...mapOrderSummary(order),
    items: items.map((item) => ({
      productId: item.product_id,
      productName: item.product_name,
      productSlug: item.product_slug,
      imageUrl: item.image_url,
      variantId: item.variant_id,
      sku: item.sku,
      variantLabel: item.variant_label,
      quantity: item.quantity,
      unitPrice: Number(item.unit_price),
      subtotal: Number((Number(item.unit_price) * item.quantity).toFixed(2)),
    })),
  };
}

export async function getReceiptAbsolutePath(orderId: string): Promise<string> {
  const { rows } = await query<{ receipt_file_path: string }>(
    `SELECT receipt_file_path
     FROM payment_receipts
     WHERE order_id = $1
     LIMIT 1`,
    [orderId]
  );

  const receiptPath = rows[0]?.receipt_file_path;
  if (!receiptPath) {
    throw new AppError('Comprobante no encontrado para esta orden.', 404);
  }

  // Evita path traversal asegurando que el archivo viva dentro de UPLOAD_ROOT
  const cleanRel = receiptPath.replace(/^\/+/, '');
  const resolved = path.resolve(process.cwd(), cleanRel);
  if (!resolved.startsWith(UPLOAD_ROOT)) {
    throw new AppError('Ruta de comprobante inválida.', 400);
  }

  return resolved;
}

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_verification: ['confirmed', 'rejected'],
  confirmed: ['delivered'],
  rejected: [],
  delivered: [],
};

export async function reviewOrderAdmin(
  orderId: string,
  adminId: string,
  newStatus: 'confirmed' | 'rejected' | 'delivered',
  reviewNotes?: string
): Promise<OrderDetailDto> {
  const { rows } = await query<{ status: OrderStatus }>(
    `SELECT status FROM orders WHERE id = $1 LIMIT 1`,
    [orderId]
  );

  const currentStatus = rows[0]?.status;
  if (!currentStatus) {
    throw new AppError('Orden no encontrada.', 404);
  }

  if (!ALLOWED_TRANSITIONS[currentStatus].includes(newStatus)) {
    throw new AppError(
      `Transición de estado no permitida: no se puede cambiar de '${currentStatus}' a '${newStatus}'.`,
      400
    );
  }

  await query(`SELECT fn_review_order($1::uuid, $2::uuid, $3::varchar, $4::text)`, [
    orderId,
    adminId,
    newStatus,
    reviewNotes ?? null,
  ]);

  return getOrderDetailAdmin(orderId);
}

// ============================================================================
// GESTIÓN DE PRODUCTOS Y VARIANTES (MÓDULO ADMIN)
// ============================================================================

export async function listAllProductsAdmin(): Promise<ProductCatalogDto[]> {
  const { rows: products } = await query<CatalogProductRow>(
    `SELECT
       v.id,
       v.slug,
       v.name,
       v.description,
       v.image_url,
       v.is_active,
       v.created_at,
       v.category_id,
       v.category_slug,
       v.category_name,
       v.base_price,
       v.total_stock,
       v.has_stock,
       v.total_units_sold,
       v.attributes
     FROM vw_catalog_products v
     ORDER BY v.created_at DESC`
  );

  if (products.length === 0) return [];

  const productIds = products.map((p) => p.id);
  const { rows: variants } = await query<VariantRow>(
    `SELECT id, product_id, sku, label, measure_value, measure_unit, price, stock, is_active
     FROM product_variants
     WHERE product_id = ANY($1::uuid[])
     ORDER BY price ASC`,
    [productIds]
  );

  const variantsByProduct = new Map<string, VariantRow[]>();
  for (const v of variants) {
    const list = variantsByProduct.get(v.product_id) ?? [];
    list.push(v);
    variantsByProduct.set(v.product_id, list);
  }

  return products.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    imageUrl: p.image_url,
    isActive: p.is_active,
    createdAt: p.created_at,
    category: {
      id: p.category_id,
      slug: p.category_slug,
      name: p.category_name,
    },
    basePrice: Number(p.base_price),
    totalStock: p.total_stock,
    hasStock: p.has_stock,
    totalUnitsSold: p.total_units_sold,
    attributes: p.attributes ?? {},
    variants: (variantsByProduct.get(p.id) ?? []).map((v) => ({
      id: v.id,
      sku: v.sku,
      label: v.label,
      measureValue: Number(v.measure_value),
      measureUnit: v.measure_unit,
      price: Number(v.price),
      stock: v.stock,
      isActive: v.is_active,
    })),
  }));
}

export async function createProductAdmin(input: CreateProductInput) {
  return withTransaction(async (client) => {
    const { rows: productRows } = await client.query<{
      id: string;
      slug: string;
      name: string;
      description: string;
      image_url: string;
      is_active: boolean;
      attributes: Record<string, unknown>;
      created_at: string;
    }>(
      `INSERT INTO products (category_id, slug, name, description, image_url, is_active, attributes)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
       RETURNING id, slug, name, description, image_url, is_active, attributes, created_at`,
      [
        input.categoryId,
        input.slug.trim().toLowerCase(),
        input.name.trim(),
        input.description.trim(),
        input.imageUrl,
        input.isActive ?? true,
        JSON.stringify(input.attributes ?? {}),
      ]
    );

    const product = productRows[0];
    const createdVariants = [];

    for (const v of input.variants) {
      const { rows: variantRows } = await client.query<
        Omit<VariantRow, 'product_id'>
      >(
        `INSERT INTO product_variants (product_id, sku, label, measure_value, measure_unit, price, stock, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, sku, label, measure_value, measure_unit, price, stock, is_active`,
        [
          product.id,
          v.sku.trim().toUpperCase(),
          v.label.trim(),
          v.measureValue,
          v.measureUnit,
          v.price,
          v.stock,
          v.isActive ?? true,
        ]
      );
      const vr = variantRows[0];
      createdVariants.push({
        id: vr.id,
        sku: vr.sku,
        label: vr.label,
        measureValue: Number(vr.measure_value),
        measureUnit: vr.measure_unit,
        price: Number(vr.price),
        stock: vr.stock,
        isActive: vr.is_active,
      });
    }

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      description: product.description,
      imageUrl: product.image_url,
      isActive: product.is_active,
      attributes: product.attributes ?? {},
      createdAt: product.created_at,
      variants: createdVariants,
    };
  });
}

export async function updateProductAdmin(
  productId: string,
  input: UpdateProductInput
) {
  const fields: string[] = [];
  const params: unknown[] = [];

  if (input.categoryId !== undefined) {
    params.push(input.categoryId);
    fields.push(`category_id = $${params.length}`);
  }
  if (input.slug !== undefined) {
    params.push(input.slug.trim().toLowerCase());
    fields.push(`slug = $${params.length}`);
  }
  if (input.name !== undefined) {
    params.push(input.name.trim());
    fields.push(`name = $${params.length}`);
  }
  if (input.description !== undefined) {
    params.push(input.description.trim());
    fields.push(`description = $${params.length}`);
  }
  if (input.imageUrl !== undefined) {
    params.push(input.imageUrl);
    fields.push(`image_url = $${params.length}`);
  }
  if (input.isActive !== undefined) {
    params.push(input.isActive);
    fields.push(`is_active = $${params.length}`);
  }
  if (input.attributes !== undefined) {
    params.push(JSON.stringify(input.attributes));
    fields.push(`attributes = $${params.length}::jsonb`);
  }

  if (fields.length === 0) {
    throw new AppError('No se enviaron campos para actualizar.', 400);
  }

  params.push(productId);
  const { rows } = await query<{
    id: string;
    category_id: string;
    slug: string;
    name: string;
    description: string;
    image_url: string;
    is_active: boolean;
    attributes: Record<string, unknown>;
  }>(
    `UPDATE products
     SET ${fields.join(', ')}
     WHERE id = $${params.length}
     RETURNING id, category_id, slug, name, description, image_url, is_active, attributes`,
    params
  );

  const updated = rows[0];
  if (!updated) {
    throw new AppError('Producto no encontrado.', 404);
  }

  return {
    id: updated.id,
    categoryId: updated.category_id,
    slug: updated.slug,
    name: updated.name,
    description: updated.description,
    imageUrl: updated.image_url,
    isActive: updated.is_active,
    attributes: updated.attributes ?? {},
  };
}

export async function createVariantAdmin(
  productId: string,
  input: CreateVariantInput
) {
  const { rows } = await query<VariantRow>(
    `INSERT INTO product_variants (product_id, sku, label, measure_value, measure_unit, price, stock, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, product_id, sku, label, measure_value, measure_unit, price, stock, is_active`,
    [
      productId,
      input.sku.trim().toUpperCase(),
      input.label.trim(),
      input.measureValue,
      input.measureUnit,
      input.price,
      input.stock,
      input.isActive ?? true,
    ]
  );

  const v = rows[0];
  return {
    id: v.id,
    productId: v.product_id,
    sku: v.sku,
    label: v.label,
    measureValue: Number(v.measure_value),
    measureUnit: v.measure_unit,
    price: Number(v.price),
    stock: v.stock,
    isActive: v.is_active,
  };
}

export async function updateVariantAdmin(
  variantId: string,
  input: UpdateVariantInput
) {
  const fields: string[] = [];
  const params: unknown[] = [];

  if (input.sku !== undefined) {
    params.push(input.sku.trim().toUpperCase());
    fields.push(`sku = $${params.length}`);
  }
  if (input.label !== undefined) {
    params.push(input.label.trim());
    fields.push(`label = $${params.length}`);
  }
  if (input.measureValue !== undefined) {
    params.push(input.measureValue);
    fields.push(`measure_value = $${params.length}`);
  }
  if (input.measureUnit !== undefined) {
    params.push(input.measureUnit);
    fields.push(`measure_unit = $${params.length}`);
  }
  if (input.price !== undefined) {
    params.push(input.price);
    fields.push(`price = $${params.length}`);
  }
  if (input.stock !== undefined) {
    params.push(input.stock);
    fields.push(`stock = $${params.length}`);
  }
  if (input.isActive !== undefined) {
    params.push(input.isActive);
    fields.push(`is_active = $${params.length}`);
  }

  if (fields.length === 0) {
    throw new AppError('No se enviaron campos para actualizar la variante.', 400);
  }

  params.push(variantId);
  const { rows } = await query<VariantRow>(
    `UPDATE product_variants
     SET ${fields.join(', ')}
     WHERE id = $${params.length}
     RETURNING id, product_id, sku, label, measure_value, measure_unit, price, stock, is_active`,
    params
  );

  const v = rows[0];
  if (!v) {
    throw new AppError('Variante no encontrada.', 404);
  }

  return {
    id: v.id,
    productId: v.product_id,
    sku: v.sku,
    label: v.label,
    measureValue: Number(v.measure_value),
    measureUnit: v.measure_unit,
    price: Number(v.price),
    stock: v.stock,
    isActive: v.is_active,
  };
}

export async function archiveProductAdmin(productId: string) {
  const { rows } = await query<{ id: string }>(
    `UPDATE products SET is_active = FALSE WHERE id = $1 RETURNING id`,
    [productId]
  );

  if (!rows[0]) {
    throw new AppError('Producto no encontrado.', 404);
  }

  return { id: rows[0].id, isActive: false };
}
