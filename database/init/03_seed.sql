-- ============================================================================
-- 03_SEED.SQL - DATOS SEMILLA INICIALES (ADMIN + 3 PRODUCTOS + 9 SUBVARIANTES)
-- Proyecto: Tienda Digital Comunidad Kasaychi - Inti Churi
-- ============================================================================

SET client_encoding = 'UTF8';

-- 1. Administrador inicial (Hash bcrypt real compatible con Node/Python/Java bcrypt)
-- Credenciales iniciales de desarrollo:
--   Email:    admin@kasaychi.org
--   Password: KasaychiAdmin2026!
INSERT INTO admins (email, password_hash, full_name)
VALUES (
  'admin@kasaychi.org',
  crypt('KasaychiAdmin2026!', gen_salt('bf', 10)),
  'Administrador Comunidad Kasaychi'
)
ON CONFLICT (email) DO NOTHING;

-- 2. Categorías base
INSERT INTO categories (slug, name)
VALUES
  ('quesos', 'Quesos Artesanales'),
  ('lacteos', 'Derivados Lácteos'),
  ('agricultura', 'Agricultura Andina')
ON CONFLICT (slug) DO NOTHING;

-- 3. Los 3 Productos Principales de Queso
WITH quesos_cat AS (
  SELECT id FROM categories WHERE slug = 'quesos' LIMIT 1
)
INSERT INTO products (category_id, slug, name, description, image_url)
SELECT
  quesos_cat.id,
  p.slug,
  p.name,
  p.description,
  p.image_url
FROM quesos_cat
CROSS JOIN (
  VALUES
    (
      'queso-mozzarella-artesanal',
      'Mozzarella Artesanal Andino',
      'Elaborado con técnica tradicional de pasta hilada y leche recién ordeñada en la Comunidad Kasaychi. Fundido uniforme, suave y sin conservantes químicos.',
      '/images/queso_mozarella.png'
    ),
    (
      'queso-oregano-y-aji',
      'Queso con Orégano & Ají',
      'Queso artesanal cremoso fusionado con hojas de orégano orgánico de altura y hojuelas seleccionadas de ají criollo ecuatoriano.',
      '/images/queso_oregano.png'
    ),
    (
      'queso-curado-especial',
      'Queso Curado Especial',
      'Queso de maduración prolongada (60+ días) afinado manualmente bajo el clima frío andino de Bolívar, de textura firme y sabor intenso.',
      '/images/queso_curado.png'
    )
) AS p(slug, name, description, image_url)
ON CONFLICT (slug) DO NOTHING;

-- 4. Las 3 Subvariantes por cada Producto (9 subvariantes en total)
WITH variants_seed (product_slug, sku, label, weight_grams, price, stock) AS (
  VALUES
    -- Subvariantes de Mozzarella Artesanal Andino
    ('queso-mozzarella-artesanal', 'KAS-QMZ-500',  'Bloque 500 g',                500,  4.00, 30),
    ('queso-mozzarella-artesanal', 'KAS-QMZ-1000', 'Bloque 1 Kilogramo',         1000,  7.50, 20),
    ('queso-mozzarella-artesanal', 'KAS-QMZ-2500', 'Barra Gastronómica 2.5 Kg',  2500, 17.90, 10),

    -- Subvariantes de Queso con Orégano & Ají
    ('queso-oregano-y-aji',        'KAS-QOA-500',  'Molde 500 g',                 500,  4.75, 22),
    ('queso-oregano-y-aji',        'KAS-QOA-1000', 'Molde 1 Kilogramo',          1000,  9.00, 14),
    ('queso-oregano-y-aji',        'KAS-QOA-2200', 'Rueda Familiar 2.2 Kg',      2200, 18.50,  8),

    -- Subvariantes de Queso Curado Especial
    ('queso-curado-especial',      'KAS-QCU-500',  'Cuña 500 g',                  500,  6.00, 15),
    ('queso-curado-especial',      'KAS-QCU-1000', 'Horma 1 Kilogramo',          1000, 11.50,  9),
    ('queso-curado-especial',      'KAS-QCU-2200', 'Rueda Madurada 2.2 Kg',      2200, 23.50,  6)
)
INSERT INTO product_variants (product_id, sku, label, weight_grams, price, stock)
SELECT
  p.id,
  vs.sku,
  vs.label,
  vs.weight_grams,
  vs.price,
  vs.stock
FROM variants_seed vs
JOIN products p ON p.slug = vs.product_slug
ON CONFLICT (sku) DO NOTHING;
