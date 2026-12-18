import { API_BASE_URL, type ApiCategory, type ApiProduct } from '../lib/apiClient';
import type { MeasureUnit } from '../types/store';

const ADMIN_TOKEN_KEY = 'kasaychi_admin_token_v1';

export type AdminOrderStatus =
  | 'pending_verification'
  | 'confirmed'
  | 'rejected'
  | 'delivered';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface AdminOrderSummary {
  orderId: string;
  orderCode: string;
  status: AdminOrderStatus;
  deliveryMethod: 'shipping' | 'pickup_community';
  shipping: {
    province: string | null;
    city: string | null;
    address: string | null;
    cost: number;
  };
  notes: string | null;
  createdAt: string;
  customer: {
    id: string;
    identification: string;
    fullName: string;
    email: string;
    phone: string;
  };
  totals: {
    totalItems: number;
    subtotal: number;
    shippingCost: number;
    total: number;
  };
  receipt: {
    id: string;
    referenceNumber: string | null;
    transferDate: string | null;
    downloadUrl: string;
    reviewedAt: string | null;
    reviewNotes: string | null;
    reviewedByAdmin: string | null;
  } | null;
}

export interface AdminOrderDetail extends AdminOrderSummary {
  items: {
    productId: string;
    productName: string;
    productSlug: string;
    imageUrl: string;
    variantId: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
}

export function getSavedAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function saveAdminToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(`No se pudo conectar con el servidor (${API_BASE_URL}).`);
  }

  const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
  if (!res.ok || !json.ok) {
    throw new Error(json.error || `Error HTTP ${res.status}`);
  }
  return json.data as T;
}

export async function loginAdminApi(email: string, password: string) {
  return apiRequest<{ token: string; admin: AdminUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function getAdminMeApi(token: string) {
  return apiRequest<AdminUser>('/api/auth/me', { method: 'GET' }, token);
}

export async function listAdminOrdersApi(
  token: string,
  status?: AdminOrderStatus
) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest<AdminOrderSummary[]>(
    `/api/admin/orders${qs}`,
    { method: 'GET' },
    token
  );
}

export async function getAdminOrderDetailApi(token: string, orderId: string) {
  return apiRequest<AdminOrderDetail>(
    `/api/admin/orders/${encodeURIComponent(orderId)}`,
    { method: 'GET' },
    token
  );
}

export async function fetchReceiptBlobApi(
  token: string,
  orderId: string
): Promise<{ url: string; contentType: string }> {
  const res = await fetch(
    `${API_BASE_URL}/api/admin/orders/${encodeURIComponent(orderId)}/receipt`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw new Error('No se pudo cargar el comprobante de pago.');
  }
  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), contentType };
}

export async function reviewAdminOrderApi(
  token: string,
  orderId: string,
  status: 'confirmed' | 'rejected' | 'delivered',
  reviewNotes?: string
) {
  return apiRequest<AdminOrderDetail>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/review`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, reviewNotes }),
    },
    token
  );
}

export async function listCategoriesApi() {
  return apiRequest<ApiCategory[]>('/api/categories', { method: 'GET' });
}

export async function listAdminProductsApi(token: string) {
  return apiRequest<ApiProduct[]>('/api/admin/products', { method: 'GET' }, token);
}

export async function createAdminProductApi(token: string, formData: FormData) {
  return apiRequest<ApiProduct>(
    '/api/admin/products',
    {
      method: 'POST',
      body: formData,
    },
    token
  );
}

export async function updateAdminProductApi(
  token: string,
  productId: string,
  formData: FormData
) {
  return apiRequest<ApiProduct>(
    `/api/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'PUT',
      body: formData,
    },
    token
  );
}

export async function createAdminVariantApi(
  token: string,
  productId: string,
  payload: {
    sku: string;
    label: string;
    measureValue: number;
    measureUnit: MeasureUnit;
    price: number;
    stock: number;
  }
) {
  return apiRequest(
    `/api/admin/products/${encodeURIComponent(productId)}/variants`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function updateAdminVariantApi(
  token: string,
  variantId: string,
  payload: {
    price?: number;
    stock?: number;
    label?: string;
    measureValue?: number;
    measureUnit?: MeasureUnit;
    isActive?: boolean;
  }
) {
  return apiRequest(
    `/api/admin/variants/${encodeURIComponent(variantId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function archiveAdminProductApi(token: string, productId: string) {
  return apiRequest(
    `/api/admin/products/${encodeURIComponent(productId)}`,
    { method: 'DELETE' },
    token
  );
}
