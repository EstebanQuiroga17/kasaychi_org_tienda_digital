/**
 * Cliente HTTP centralizado para conectar `kasaychi-astro` con `backend/` (Express + PostgreSQL).
 */

import type { MeasureUnit, Product, ProductCategory } from '../types/store';

export const API_BASE_URL = (
  import.meta.env.PUBLIC_API_URL || 'http://localhost:4000'
).replace(/\/+$/, '');

export function resolveAssetUrl(url: string): string {
  if (!url) return '/images/QUESO.jpg';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  if (url.startsWith('/uploads/')) {
    return `${API_BASE_URL}${url}`;
  }
  return url;
}

export interface ApiCategory {
  id: string;
  slug: string;
  name: string;
  productCount: number;
}

export interface ApiProductVariant {
  id: string;
  sku: string;
  label: string;
  measureValue: number;
  measureUnit: MeasureUnit;
  price: number;
  stock: number;
  isActive?: boolean;
}

export interface ApiProduct {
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
  variants: ApiProductVariant[];
}

export function mapApiProductToStoreProduct(api: ApiProduct): Product {
  const attrs = api.attributes ?? {};
  const ingredients = Array.isArray(attrs.ingredientes)
    ? attrs.ingredientes.map(String)
    : [];

  const categorySlug = (
    ['quesos', 'lacteos', 'agricultura'].includes(api.category.slug)
      ? api.category.slug
      : 'quesos'
  ) as ProductCategory;

  const weightSummary = api.variants
    .map((v) => `${v.measureValue} ${v.measureUnit}`)
    .join(' / ');

  return {
    id: api.id,
    slug: api.slug,
    name: api.name,
    subtitle: api.category.name,
    category: categorySlug,
    shortDescription: api.description,
    description: api.description,
    price: api.basePrice,
    variants: api.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      label: v.label,
      measureValue: v.measureValue,
      measureUnit: v.measureUnit,
      price: v.price,
      stock: v.stock,
      isActive: v.isActive,
    })),
    images: [resolveAssetUrl(api.imageUrl)],
    badges: [
      api.category.name,
      ...(api.totalUnitsSold > 0 ? ['Más Vendido'] : ['Artesanal']),
    ],
    featured: api.totalUnitsSold > 0,
    inStock: api.totalStock > 0,
    rating: 4.9,
    reviewsCount: Math.max(12, api.totalUnitsSold),
    totalUnitsSold: api.totalUnitsSold,
    attributes: attrs,
    specs: {
      weight: weightSummary || 'Presentación estándar',
      origin: String(attrs.origen || 'Comunidad Kasaychi, Guaranda - Bolívar'),
      altitude: attrs.altitud_msnm ? `${attrs.altitud_msnm} m.s.n.m.` : '3.200 m.s.n.m.',
      conservation: String(attrs.conservacion || 'Refrigeración recomendada'),
      maturation: attrs.maduracion_dias ? `${attrs.maduracion_dias} días` : undefined,
      ingredients:
        ingredients.length > 0
          ? ingredients
          : ['Producto 100% artesanal de la Comunidad Kasaychi'],
    },
  };
}
