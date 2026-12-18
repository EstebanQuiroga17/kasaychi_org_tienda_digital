-- ============================================================================
-- 03_SEED.SQL - DATOS SEMILLA INICIALES (MODELO HÍBRIDO RELACIONAL + JSONB)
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

-- 3. Los 3 Productos Principales con Atributos Específicos No-Relacionales (JSONB)
WITH quesos_cat AS (
  SELECT id FROM categories WHERE slug = 'quesos' LIMIT 1
)
INSERT INTO products (category_id, slug, name, description, image_url, attributes)
SELECT
  quesos_cat.id,
  p.slug,
  p.name,
  p.description,
  p.image_url,
  p.attributes::jsonb
FROM quesos_cat
CROSS JOIN (
  VALUES
    (
      'queso-mozzarella-artesanal',
      'Mozzarella Artesanal Andino',
      'Elaborado con técnica tradicional de pasta hilada y leche recién ordeñada en la Comunidad Kasaychi. Fundido uniforme, suave y sin conservantes químicos.',
      '/images/queso_mozarella.png',
      '{
        "tipo_leche": "Vaca (libre pastoreo)",
        "pasteurizado": true,
        "tecnica": "Pasta hilada (pasta filata)",
        "maduracion_dias": 2,
        "origen": "Comunidad Kasaychi, Guaranda - Bolívar",
        "altitud_msnm": 3200,
        "conservacion": "Refrigeración entre 2°C y 6°C",
        "ingredientes": ["Leche fresca entera de vaca", "Fermentos lácticos", "Cuajo natural", "Sal mineral"]
      }'
    ),
    (
      'queso-oregano-y-aji',
      'Queso con Orégano & Ají',
      'Queso artesanal cremoso fusionado con hojas de orégano orgánico de altura y hojuelas seleccionadas de ají criollo ecuatoriano.',
      '/images/queso_oregano.png',
      '{
        "tipo_leche": "Vaca (libre pastoreo)",
        "pasteurizado": true,
        "nivel_picante": "Suave - Medio",
        "maduracion_dias": 12,
        "origen": "Comunidad Kasaychi, Guaranda - Bolívar",
        "altitud_msnm": 3200,
        "conservacion": "Refrigeración entre 4°C y 8°C",
        "ingredientes": ["Leche entera pasteurizada", "Orégano orgánico de altura", "Hojuelas de ají criollo", "Cuajo natural", "Sal"]
      }'
    ),
    (
      'queso-curado-especial',
      'Queso Curado Especial',
      'Queso de maduración prolongada (60+ días) afinado manualmente bajo el clima frío andino de Bolívar, de textura firme y sabor intenso.',
      '/images/queso_curado.png',
      '{
        "tipo_leche": "Vaca / Mezcla andina",
        "pasteurizado": false,
        "corteza": "Natural cepillada",
        "maduracion_dias": 60,
        "origen": "Cava Comunitaria Kasaychi, Guaranda",
        "altitud_msnm": 3300,
        "conservacion": "Lugar fresco o refrigeración entre 6°C y 10°C",
        "ingredientes": ["Leche entera controlada de altura", "Fermentos de afinado andino", "Cuajo natural", "Sal marina"]
      }'
    )
) AS p(slug, name, description, image_url, attributes)
ON CONFLICT (slug) DO NOTHING;

-- 4. Las 3 Subvariantes por Producto (usando measure_value + measure_unit)
WITH variants_seed (product_slug, sku, label, measure_value, measure_unit, price, stock) AS (
  VALUES
    -- Subvariantes de Mozzarella Artesanal Andino
    ('queso-mozzarella-artesanal', 'KAS-QMZ-500',  'Bloque 500 g',                500,  'g',   4.00, 30),
    ('queso-mozzarella-artesanal', 'KAS-QMZ-1000', 'Bloque 1 Kilogramo',            1,  'kg',  7.50, 20),
    ('queso-mozzarella-artesanal', 'KAS-QMZ-2500', 'Barra Gastronómica 2.5 Kg',   2.5,  'kg', 17.90, 10),

    -- Subvariantes de Queso con Orégano & Ají
    ('queso-oregano-y-aji',        'KAS-QOA-500',  'Molde 500 g',                 500,  'g',   4.75, 22),
    ('queso-oregano-y-aji',        'KAS-QOA-1000', 'Molde 1 Kilogramo',             1,  'kg',  9.00, 14),
    ('queso-oregano-y-aji',        'KAS-QOA-2200', 'Rueda Familiar 2.2 Kg',       2.2,  'kg', 18.50,  8),

    -- Subvariantes de Queso Curado Especial
    ('queso-curado-especial',      'KAS-QCU-500',  'Cuña 500 g',                  500,  'g',   6.00, 15),
    ('queso-curado-especial',      'KAS-QCU-1000', 'Horma 1 Kilogramo',             1,  'kg', 11.50,  9),
    ('queso-curado-especial',      'KAS-QCU-2200', 'Rueda Madurada 2.2 Kg',       2.2,  'kg', 23.50,  6)
)
INSERT INTO product_variants (product_id, sku, label, measure_value, measure_unit, price, stock)
SELECT
  p.id,
  vs.sku,
  vs.label,
  vs.measure_value,
  vs.measure_unit,
  vs.price,
  vs.stock
FROM variants_seed vs
JOIN products p ON p.slug = vs.product_slug
ON CONFLICT (sku) DO NOTHING;
