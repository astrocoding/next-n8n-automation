import { z } from "zod";

export const createTransactionSchema = z.object({
  marketplace: z.string().optional().nullable(),
  transactionCode: z.string().optional().nullable(),
  transactionType: z.string().optional().nullable(),
  transactionDate: z.string().optional().nullable(),
  storeName: z.string().optional().nullable(),
  productSequence: z.coerce.number().int().positive().optional().nullable(),
  productName: z.string().min(1, "Product name is required.").max(255),
  productQty: z.coerce.number().optional().nullable(),
  productPrice: z.coerce.number().optional().nullable(),
  customerNumber: z.string().optional().nullable(),
  customerName: z.string().optional().nullable(),
  tokenNumber: z.string().optional().nullable(),
  recipientName: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  subtotal: z.coerce.number().optional().nullable(),
  sellerDiscount: z.coerce.number().optional().nullable(),
  platformDiscount: z.coerce.number().optional().nullable(),
  shippingCost: z.coerce.number().optional().nullable(),
  shippingDiscount: z.coerce.number().optional().nullable(),
  shippingInsurance: z.coerce.number().optional().nullable(),
  codFee: z.coerce.number().optional().nullable(),
  voucherDiscount: z.coerce.number().optional().nullable(),
  serviceFee: z.coerce.number().optional().nullable(),
  totalPayment: z.coerce.number().optional().nullable(),
  receivedDate: z.string().optional().nullable(),
});

export const updateTransactionSchema = createTransactionSchema.partial();
