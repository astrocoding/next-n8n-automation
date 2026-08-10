export interface Transaction {
  id: string;
  userId: string;
  marketplace?: string | null;
  transactionCode?: string | null;
  categoryName?: string | null;
  transactionType?: string | null;
  transactionDate?: string | null;
  storeName?: string | null;
  productSequence?: number | null;
  productName: string;
  productQty?: number | null;
  productPrice?: number | null;
  customerNumber?: string | null;
  customerName?: string | null;
  tokenNumber?: string | null;
  recipientName?: string | null;
  address?: string | null;
  isFallbackRecipient?: boolean;
  isFallbackAddress?: boolean;
  subtotal?: number | null;
  sellerDiscount?: number | null;
  platformDiscount?: number | null;
  shippingCost?: number | null;
  shippingDiscount?: number | null;
  shippingInsurance?: number | null;
  codFee?: number | null;
  voucherDiscount?: number | null;
  serviceFee?: number | null;
  totalPayment?: number | null;
  receivedDate?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  marketplace: string | null;
  transaction_code: string | null;
  transaction_type: string | null;
  transaction_date: Date | null;
  store_name: string | null;
  product_sequence: number | null;
  product_name: string;
  product_qty: string | null;
  product_price: string | null;
  customer_number: string | null;
  customer_name: string | null;
  token_number: string | null;
  recipient_name: string | null;
  address: string | null;
  subtotal: string | null;
  seller_discount: string | null;
  platform_discount: string | null;
  shipping_cost: string | null;
  shipping_discount: string | null;
  shipping_insurance: string | null;
  cod_fee: string | null;
  voucher_discount: string | null;
  service_fee: string | null;
  total_payment: string | null;
  received_date: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface UnmappedCategoryNotice {
  recipientName: string;
  address: string;
  count: number;
}
