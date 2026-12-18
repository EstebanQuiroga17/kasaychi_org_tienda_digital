import { query } from '../config/db';
import { removeFileIfExists } from '../config/upload';
import type {
  CreatedOrderDto,
  CreatedOrderRow,
  CreateOrderPayload,
  OrderItemInput,
} from '../models';

/**
 * Consolida ítems repetidos sumando sus cantidades para respetar
 * PRIMARY KEY (order_id, variant_id) en order_items.
 */
function mergeDuplicateItems(
  items: OrderItemInput[]
): { variant_id: string; quantity: number }[] {
  const merged = new Map<string, number>();
  for (const item of items) {
    const current = merged.get(item.variantId) ?? 0;
    merged.set(item.variantId, current + item.quantity);
  }
  return Array.from(merged.entries()).map(([variant_id, quantity]) => ({
    variant_id,
    quantity,
  }));
}

export async function createOrder(
  payload: CreateOrderPayload
): Promise<CreatedOrderDto> {
  const normalizedItems = mergeDuplicateItems(payload.items);

  try {
    const { rows } = await query<CreatedOrderRow>(
      `SELECT * FROM fn_create_order(
        $1::varchar,
        $2::varchar,
        $3::varchar,
        $4::varchar,
        $5::varchar,
        $6::varchar,
        $7::varchar,
        $8::text,
        $9::text,
        $10::varchar,
        $11::date,
        $12::text,
        $13::jsonb
      )`,
      [
        payload.identification,
        payload.fullName,
        payload.email,
        payload.phone,
        payload.deliveryMethod,
        payload.shippingProvince ?? null,
        payload.shippingCity ?? null,
        payload.shippingAddress ?? null,
        payload.notes ?? null,
        payload.referenceNumber,
        payload.transferDate,
        payload.receiptFilePath,
        JSON.stringify(normalizedItems),
      ]
    );

    const created = rows[0];
    return {
      orderId: created.order_id,
      orderCode: created.order_code,
      subtotal: Number(created.subtotal),
      shippingCost: Number(created.shipping_cost),
      total: Number(created.total),
      status: created.status,
      createdAt: created.created_at,
    };
  } catch (error) {
    // Si PostgreSQL rechaza la orden (ej. stock insuficiente), eliminamos el comprobante huérfano
    removeFileIfExists(payload.receiptAbsolutePath);
    throw error;
  }
}
