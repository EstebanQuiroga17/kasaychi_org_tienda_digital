import { API_BASE_URL } from '../lib/apiClient';
import type { CartItem, CustomerInfo, Order, OrderItem } from '../types/store';

export interface CreateOrderInput {
  customer: CustomerInfo;
  items: CartItem[];
  bankAccountSelected: string;
  referenceNumber: string;
  transferDate: string;
  receiptFile: File;
}

/**
 * Calcula costos de envío estimados en el cliente (el servidor recalcula
 * el valor definitivo en PostgreSQL dentro de `fn_create_order`).
 */
export function calculateOrderTotals(
  items: CartItem[],
  deliveryMethod: CustomerInfo['deliveryMethod']
) {
  const subtotal = Number(
    items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0).toFixed(2)
  );
  const shipping =
    deliveryMethod === 'pickup_community' ? 0 : subtotal >= 25 ? 0 : 3.5;
  const total = Number((subtotal + shipping).toFixed(2));

  return { subtotal, shipping, total };
}

/**
 * Envía el pedido y el archivo del comprobante bancario al Backend REST
 * (`POST /api/orders` -> `fn_create_order` en PostgreSQL).
 */
export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const formData = new FormData();
  formData.append('identification', input.customer.identification.trim());
  formData.append('fullName', input.customer.fullName.trim());
  formData.append('email', input.customer.email.trim());
  formData.append('phone', input.customer.phone.trim());
  formData.append('deliveryMethod', input.customer.deliveryMethod);

  if (input.customer.deliveryMethod === 'shipping') {
    formData.append('shippingProvince', input.customer.province.trim());
    formData.append('shippingCity', input.customer.city.trim());
    formData.append('shippingAddress', input.customer.address.trim());
  }

  if (input.customer.notes?.trim()) {
    formData.append('notes', input.customer.notes.trim());
  }

  formData.append('referenceNumber', input.referenceNumber.trim());
  formData.append('transferDate', input.transferDate);
  formData.append(
    'items',
    JSON.stringify(
      input.items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      }))
    )
  );
  formData.append('receipt', input.receiptFile, input.receiptFile.name);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/orders`, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      `No se pudo conectar con el servidor de pedidos (${API_BASE_URL}). Verifica que el backend esté corriendo.`
    );
  }

  const json = (await response.json()) as {
    ok: boolean;
    error?: string;
    data?: {
      orderId: string;
      orderCode: string;
      subtotal: number;
      shippingCost: number;
      total: number;
      status: Order['status'];
      createdAt: string;
    };
  };

  if (!response.ok || !json.ok || !json.data) {
    throw new Error(
      json.error || 'No se pudo registrar el pedido. Revisa los datos e intenta nuevamente.'
    );
  }

  const created = json.data;

  const orderItems: OrderItem[] = input.items.map((item) => ({
    productId: item.productId,
    slug: item.slug,
    productName: item.name,
    variantId: item.variantId,
    variantLabel: item.variantLabel,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    subtotal: Number((item.unitPrice * item.quantity).toFixed(2)),
    image: item.image,
  }));

  return {
    id: created.orderCode,
    createdAt: created.createdAt,
    updatedAt: created.createdAt,
    status: created.status,
    customer: input.customer,
    items: orderItems,
    totals: {
      subtotal: created.subtotal,
      shipping: created.shippingCost,
      total: created.total,
    },
    payment: {
      method: 'bank_transfer',
      bankAccountSelected: input.bankAccountSelected,
      referenceNumber: input.referenceNumber.trim(),
      transferDate: input.transferDate,
      receiptFileName: input.receiptFile.name,
      receiptMimeType: input.receiptFile.type || 'application/octet-stream',
      receiptSizeBytes: input.receiptFile.size,
      receiptUrl: '',
    },
  };
}
