import { query } from '../config/db';
import type {
  CatalogFilters,
  CatalogProductRow,
  CategoryDto,
  CategoryRow,
  ProductCatalogDto,
  VariantRow,
} from '../models';
import { AppError } from '../middlewares/error.middleware';

export async function listCategories(): Promise<CategoryDto[]> {
  const { rows } = await query<CategoryRow>(
    `SELECT
       c.id,
       c.slug,
       c.name,
       COUNT(p.id) FILTER (WHERE p.is_active = TRUE) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.name ASC`
  );

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    productCount: Number(row.product_count),
  }));
}

export async function listCatalogProducts(
  filters: CatalogFilters = {}
): Promise<ProductCatalogDto[]> {
  const conditions: string[] = ['v.is_active = TRUE'];
  const params: unknown[] = [];

  if (filters.category && filters.category !== 'all') {
    params.push(filters.category);
    conditions.push(`v.category_slug = $${params.length}`);
  }

  if (filters.search && filters.search.trim().length > 0) {
    params.push(`%${filters.search.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(v.name ILIKE $${idx} OR v.description ILIKE $${idx} OR v.attributes::text ILIKE $${idx})`
    );
  }

  if (typeof filters.minPrice === 'number') {
    params.push(filters.minPrice);
    conditions.push(`v.base_price >= $${params.length}`);
  }

  if (typeof filters.maxPrice === 'number') {
    params.push(filters.maxPrice);
    conditions.push(`v.base_price <= $${params.length}`);
  }

  let orderBy = 'v.total_units_sold DESC, v.name ASC';
  if (filters.sort === 'price_asc') {
    orderBy = 'v.base_price ASC, v.name ASC';
  } else if (filters.sort === 'price_desc') {
    orderBy = 'v.base_price DESC, v.name ASC';
  } else if (filters.sort === 'newest') {
    orderBy = 'v.created_at DESC';
  }

  const sql = `
    SELECT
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
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderBy}
  `;

  const { rows: products } = await query<CatalogProductRow>(sql, params);

  if (products.length === 0) {
    return [];
  }

  const productIds = products.map((p) => p.id);
  const { rows: variants } = await query<VariantRow>(
    `SELECT id, product_id, sku, label, measure_value, measure_unit, price, stock, is_active
     FROM product_variants
     WHERE product_id = ANY($1::uuid[]) AND is_active = TRUE
     ORDER BY price ASC`,
    [productIds]
  );

  const variantsByProduct = new Map<string, VariantRow[]>();
  for (const variant of variants) {
    const list = variantsByProduct.get(variant.product_id) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.product_id, list);
  }

  return products.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    imageUrl: product.image_url,
    category: {
      id: product.category_id,
      slug: product.category_slug,
      name: product.category_name,
    },
    basePrice: Number(product.base_price),
    totalStock: product.total_stock,
    hasStock: product.has_stock,
    totalUnitsSold: product.total_units_sold,
    attributes: product.attributes ?? {},
    createdAt: product.created_at,
    variants: (variantsByProduct.get(product.id) ?? []).map((v) => ({
      id: v.id,
      sku: v.sku,
      label: v.label,
      measureValue: Number(v.measure_value),
      measureUnit: v.measure_unit,
      price: Number(v.price),
      stock: v.stock,
    })),
  }));
}

export async function getProductBySlug(slug: string): Promise<ProductCatalogDto> {
  const { rows } = await query<CatalogProductRow>(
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
     WHERE v.slug = $1 AND v.is_active = TRUE
     LIMIT 1`,
    [slug]
  );

  const product = rows[0];
  if (!product) {
    throw new AppError('Producto no encontrado.', 404);
  }

  const { rows: variants } = await query<VariantRow>(
    `SELECT id, product_id, sku, label, measure_value, measure_unit, price, stock, is_active
     FROM product_variants
     WHERE product_id = $1 AND is_active = TRUE
     ORDER BY price ASC`,
    [product.id]
  );

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    imageUrl: product.image_url,
    category: {
      id: product.category_id,
      slug: product.category_slug,
      name: product.category_name,
    },
    basePrice: Number(product.base_price),
    totalStock: product.total_stock,
    hasStock: product.has_stock,
    totalUnitsSold: product.total_units_sold,
    attributes: product.attributes ?? {},
    createdAt: product.created_at,
    variants: variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      label: v.label,
      measureValue: Number(v.measure_value),
      measureUnit: v.measure_unit,
      price: Number(v.price),
      stock: v.stock,
    })),
  };
}
