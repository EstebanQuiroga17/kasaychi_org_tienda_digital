export type OrderStatus =
  | 'pending_verification'
  | 'confirmed'
  | 'rejected'
  | 'delivered';

export type DeliveryMethod = 'shipping' | 'pickup_community';

export interface OrderItemInput {
  variantId: string;
  quantity: number;
}

export interface CreateOrderPayload {
  identification: string;
  fullName: string;
  email: string;
  phone: string;
  deliveryMethod: DeliveryMethod;
  shippingProvince?: string;
  shippingCity?: string;
  shippingAddress?: string;
  notes?: string;
  referenceNumber: string;
  transferDate: string; // YYYY-MM-DD
  receiptFilePath: string;
  receiptAbsolutePath: string;
  items: OrderItemInput[];
}

export interface CreatedOrderRow {
  order_id: string;
  order_code: string;
  subtotal: string;
  shipping_cost: string;
  total: string;
  status: OrderStatus;
  created_at: string;
}

export interface CreatedOrderDto {
  orderId: string;
  orderCode: string;
  subtotal: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface OrderSummaryRow {
  order_id: string;
  order_code: string;
  status: OrderStatus;
  delivery_method: DeliveryMethod;
  shipping_province: string | null;
  shipping_city: string | null;
  shipping_address: string | null;
  shipping_cost: string;
  notes: string | null;
  created_at: string;
  customer_id: string;
  customer_identification: string;
  customer_full_name: string;
  customer_email: string;
  customer_phone: string;
  total_items: number;
  subtotal: string;
  total: string;
  receipt_id: string | null;
  reference_number: string | null;
  transfer_date: string | null;
  receipt_file_path: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  reviewed_by_admin: string | null;
}

export interface OrderItemDetailRow {
  order_id: string;
  variant_id: string;
  quantity: number;
  unit_price: string;
  sku: string;
  variant_label: string;
  product_id: string;
  product_name: string;
  product_slug: string;
  image_url: string;
}

export interface OrderSummaryDto {
  orderId: string;
  orderCode: string;
  status: OrderStatus;
  deliveryMethod: DeliveryMethod;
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

export interface OrderItemDetailDto {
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
}

export interface OrderDetailDto extends OrderSummaryDto {
  items: OrderItemDetailDto[];
}
