import { BANK_ACCOUNTS } from '../config/storeConfig';
import {
  API_BASE_URL,
  mapApiProductToStoreProduct,
  type ApiCategory,
  type ApiProduct,
} from '../lib/apiClient';
import type { Product, ProductCategory, BankAccountInfo } from '../types/store';

/**
 * Obtiene productos desde el Backend REST (Express + PostgreSQL).
 * En compilación estática sin servidor activo retorna [] sin usar datos mock.
 */
export async function getAllProducts(): Promise<Product[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/products`);
    if (res.ok) {
      const json = (await res.json()) as { ok: boolean; data: ApiProduct[] };
      if (json.ok && Array.isArray(json.data)) {
        return json.data.map(mapApiProductToStoreProduct);
      }
    }
  } catch {
    // Sin fallback mock: si el backend no está encendido durante el build, se hidrata en vivo en el cliente
  }
  return [];
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(slug)}`);
    if (res.ok) {
      const json = (await res.json()) as { ok: boolean; data: ApiProduct };
      if (json.ok && json.data) {
        return mapApiProductToStoreProduct(json.data);
      }
    }
  } catch {
    // Sin fallback mock
  }
  return undefined;
}

/**
 * Consultas en vivo desde el navegador hacia el Backend Express + PostgreSQL.
 */
export async function fetchLiveProducts(): Promise<Product[]> {
  const res = await fetch(`${API_BASE_URL}/api/products?sort=best_sellers`);
  if (!res.ok) {
    throw new Error('No se pudo cargar el catálogo desde el servidor.');
  }
  const json = (await res.json()) as { ok: boolean; data: ApiProduct[] };
  return (json.data ?? []).map(mapApiProductToStoreProduct);
}

export async function fetchLiveProductBySlug(slug: string): Promise<Product> {
  const res = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(slug)}`);
  const json = (await res.json()) as { ok: boolean; data?: ApiProduct; error?: string };
  if (!res.ok || !json.ok || !json.data) {
    throw new Error(json.error || 'Producto no encontrado.');
  }
  return mapApiProductToStoreProduct(json.data);
}

export async function fetchLiveCategories(): Promise<ApiCategory[]> {
  const res = await fetch(`${API_BASE_URL}/api/categories`);
  if (!res.ok) {
    throw new Error('No se pudieron cargar las categorías.');
  }
  const json = (await res.json()) as { ok: boolean; data: ApiCategory[] };
  return json.data ?? [];
}

export async function getRelatedProducts(
  currentProductId: string,
  category: ProductCategory,
  limit = 3
): Promise<Product[]> {
  const all = await getAllProducts();
  const sameCategory = all.filter(
    (p) => p.id !== currentProductId && p.category === category
  );
  const others = all.filter(
    (p) => p.id !== currentProductId && p.category !== category
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export function getBankAccounts(): BankAccountInfo[] {
  return BANK_ACCOUNTS;
}
