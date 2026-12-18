export type MeasureUnit = 'g' | 'kg' | 'ml' | 'l' | 'unidad';

export type CatalogSortOption =
  | 'best_sellers'
  | 'price_asc'
  | 'price_desc'
  | 'newest';

export interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  product_count: string;
}

export interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  productCount: number;
}

export interface CatalogProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  image_url: string;
  is_active: boolean;
  created_at: string;
  category_id: string;
  category_slug: string;
  category_name: string;
  base_price: string;
  total_stock: number;
  has_stock: boolean;
  total_units_sold: number;
  attributes: Record<string, unknown>;
}

export interface VariantRow {
  id: string;
  product_id: string;
  sku: string;
  label: string;
  measure_value: string;
  measure_unit: MeasureUnit;
  price: string;
  stock: number;
  is_active: boolean;
}

export interface ProductVariantDto {
  id: string;
  sku: string;
  label: string;
  measureValue: number;
  measureUnit: MeasureUnit;
  price: number;
  stock: number;
  isActive?: boolean;
}

export interface ProductCatalogDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  isActive?: boolean;
  category: {
    id: string;
    slug: string;
    name: string;
  };
  basePrice: number;
  totalStock: number;
  hasStock?: boolean;
  totalUnitsSold: number;
  attributes: Record<string, unknown>;
  createdAt: string;
  variants: ProductVariantDto[];
}

export interface CatalogFilters {
  category?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: CatalogSortOption;
}

export interface CreateVariantInput {
  sku: string;
  label: string;
  measureValue: number;
  measureUnit: MeasureUnit;
  price: number;
  stock: number;
  isActive?: boolean;
}

export interface UpdateVariantInput {
  sku?: string;
  label?: string;
  measureValue?: number;
  measureUnit?: MeasureUnit;
  price?: number;
  stock?: number;
  isActive?: boolean;
}

export interface CreateProductInput {
  categoryId: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  isActive?: boolean;
  attributes?: Record<string, unknown>;
  variants: CreateVariantInput[];
}

export interface UpdateProductInput {
  categoryId?: string;
  slug?: string;
  name?: string;
  description?: string;
  imageUrl?: string;
  isActive?: boolean;
  attributes?: Record<string, unknown>;
}
