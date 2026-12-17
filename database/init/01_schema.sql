-- ============================================================================
-- 01_SCHEMA.SQL - ESQUEMA RELACIONAL EN 3RA FORMA NORMAL (3FN)
-- Proyecto: Tienda Digital Comunidad Kasaychi - Inti Churi
-- Motor: PostgreSQL 16+ (100% Estándar / Portable en Docker)
-- ============================================================================

SET client_encoding = 'UTF8';

-- Extensión estándar de PostgreSQL para hashing bcrypt (crypt / gen_salt)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Secuencia y generador legible de códigos de orden (Ej: KAS-2026-1001)
CREATE SEQUENCE IF NOT EXISTS order_code_seq START 1001;

CREATE OR REPLACE FUNCTION generate_order_code()
RETURNS VARCHAR
LANGUAGE sql
AS $$
  SELECT ('KAS-' || EXTRACT(YEAR FROM CURRENT_TIMESTAMP)::TEXT || '-' || LPAD(nextval('order_code_seq')::TEXT, 4, '0'))::VARCHAR;
$$;

-- ============================================================================
-- 1. ADMINISTRADORES (Autenticados por la API REST con bcrypt + JWT)
-- ============================================================================
CREATE TABLE admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 2. CATEGORÍAS DE PRODUCTOS
-- ============================================================================
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL
);

-- ============================================================================
-- 3. PRODUCTOS (Sin precios, stock ni banderas derivadas -> 3FN pura)
-- ============================================================================
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 4. SUBVARIANTES DE PRODUCTO (Presentación, Peso, Precio actual y Stock real)
-- ============================================================================
CREATE TABLE product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku VARCHAR(50) NOT NULL UNIQUE,
  label VARCHAR(100) NOT NULL,
  weight_grams INTEGER NOT NULL CHECK (weight_grams > 0),
  price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ============================================================================
-- 5. COMPRADORES (Guest Checkout sin contraseña, identificados por Cédula/RUC)
-- ============================================================================
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identification VARCHAR(13) NOT NULL UNIQUE CHECK (LENGTH(TRIM(identification)) BETWEEN 10 AND 13),
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(25) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 6. ÓRDENES / PEDIDOS (Sin subtotales ni totales almacenados -> 3FN pura)
-- ============================================================================
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code VARCHAR(25) NOT NULL UNIQUE DEFAULT generate_order_code(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification', 'confirmed', 'rejected', 'delivered')),
  delivery_method VARCHAR(30) NOT NULL
    CHECK (delivery_method IN ('shipping', 'pickup_community')),
  shipping_province VARCHAR(80),
  shipping_city VARCHAR(80),
  shipping_address TEXT,
  shipping_cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (shipping_cost >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  -- Regla de integridad: Si es envío a domicilio, provincia, ciudad y dirección son obligatorias
  CONSTRAINT chk_orders_shipping_address CHECK (
    delivery_method = 'pickup_community'
    OR (
      COALESCE(TRIM(shipping_province), '') <> ''
      AND COALESCE(TRIM(shipping_city), '') <> ''
      AND COALESCE(TRIM(shipping_address), '') <> ''
    )
  )
);

-- ============================================================================
-- 7. DETALLE DE ORDEN (Llave compuesta 2FN/3FN, guarda precio histórico pactado)
-- ============================================================================
CREATE TABLE order_items (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0),
  PRIMARY KEY (order_id, variant_id)
);

-- ============================================================================
-- 8. COMPROBANTES DE PAGO Y AUDITORÍA DEL ADMIN (Relación 1:1 con ORDERS)
-- ============================================================================
CREATE TABLE payment_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  reference_number VARCHAR(80) NOT NULL,
  transfer_date DATE NOT NULL,
  receipt_file_path TEXT NOT NULL,
  reviewed_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 9. ÍNDICES PARA LLAVES FORÁNEAS Y CONSULTAS FRECUENTES
-- ============================================================================
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_variants_product_id ON product_variants(product_id);
CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_status_created ON orders(status, created_at DESC);
CREATE INDEX idx_order_items_variant_id ON order_items(variant_id);
CREATE INDEX idx_receipts_reviewed_by ON payment_receipts(reviewed_by);
