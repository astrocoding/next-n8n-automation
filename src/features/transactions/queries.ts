import crypto from "node:crypto";
import { pool } from "@/lib/db/pool";
import { withTransaction } from "@/lib/db/transaction";
import { PaginationParams } from "@/lib/http/pagination";
import { Transaction, TransactionRow, UnmappedCategoryNotice } from "./types";
import { createAuditLog } from "@/features/audit/service";
import { getCategories } from "@/features/categories/queries";

const SORT_ALLOWLIST: Record<string, string> = {
  createdAt: "created_at",
  productName: "product_name",
  totalPayment: "total_payment",
  transactionDate: "transaction_date",
  marketplace: "marketplace",
  transactionCode: "transaction_code",
  recipientName: "recipient_name",
};

function mapRowToTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    userId: row.user_id,
    marketplace: row.marketplace,
    transactionCode: row.transaction_code,
    transactionType: row.transaction_type,
    transactionDate: row.transaction_date ? row.transaction_date.toISOString() : null,
    storeName: row.store_name,
    productSequence: row.product_sequence,
    productName: row.product_name,
    productQty: row.product_qty ? parseFloat(row.product_qty) : null,
    productPrice: row.product_price ? parseFloat(row.product_price) : null,
    customerNumber: row.customer_number,
    customerName: row.customer_name,
    tokenNumber: row.token_number,
    recipientName: row.recipient_name,
    address: row.address,
    subtotal: row.subtotal ? parseFloat(row.subtotal) : null,
    sellerDiscount: row.seller_discount ? parseFloat(row.seller_discount) : null,
    platformDiscount: row.platform_discount ? parseFloat(row.platform_discount) : null,
    shippingCost: row.shipping_cost ? parseFloat(row.shipping_cost) : null,
    shippingDiscount: row.shipping_discount ? parseFloat(row.shipping_discount) : null,
    shippingInsurance: row.shipping_insurance ? parseFloat(row.shipping_insurance) : null,
    codFee: row.cod_fee ? parseFloat(row.cod_fee) : null,
    voucherDiscount: row.voucher_discount ? parseFloat(row.voucher_discount) : null,
    serviceFee: row.service_fee ? parseFloat(row.service_fee) : null,
    totalPayment: row.total_payment ? parseFloat(row.total_payment) : null,
    receivedDate: row.received_date,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
  };
}

function parseNum(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = typeof val === "number" ? val : parseFloat(String(val).replace(/,/g, ""));
  return isNaN(num) ? null : num;
}

function parseTransactionDate(raw: unknown): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const str = raw.trim();
  if (!str) return null;

  // Pattern: "DD/MM/YYYY HH:mm:ss" or "DD-MM-YYYY HH:mm:ss"
  const match = str.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})(?:\s+(\d{2}):(\d{2}):(\d{2}))?/);
  if (match) {
    const [, day, month, year, hh = "00", mm = "00", ss = "00"] = match;
    const iso = `${year}-${month}-${day}T${hh}:${mm}:${ss}+07:00`;
    const d = new Date(iso);
    if (!isNaN(d.getTime())) return d;
  }

  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export async function getTransactions(
  userId: string,
  params: PaginationParams
): Promise<{
  data: Transaction[];
  totalItems: number;
  unmappedCategoriesInfo?: UnmappedCategoryNotice[];
}> {
  const { limit, offset, search, sort, order } = params;

  // 1. Fetch User Profile Fallbacks
  const userRes = await pool.query<{ name: string; address: string | null }>(
    `SELECT name, address FROM users WHERE id = $1 LIMIT 1`,
    [userId]
  );
  const userName = userRes.rows[0]?.name || "User";
  const userAddress = userRes.rows[0]?.address || null;

  // 2. Fetch User Categories
  const categories = await getCategories(userId);

  const sortColumn = SORT_ALLOWLIST[sort || "createdAt"] || "created_at";
  const orderDirection = order === "asc" ? "ASC" : "DESC";

  const conditions = ["user_id = $1", "deleted_at IS NULL"];
  const queryParams: unknown[] = [userId];

  if (search) {
    queryParams.push(`%${search}%`);
    const searchIdx = queryParams.length;
    conditions.push(
      `(marketplace ILIKE $${searchIdx} OR transaction_code ILIKE $${searchIdx} OR product_name ILIKE $${searchIdx} OR recipient_name ILIKE $${searchIdx} OR store_name ILIKE $${searchIdx})`
    );
  }

  const whereClause = conditions.join(" AND ");

  // Count total matching items
  const countRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM transactions WHERE ${whereClause}`,
    queryParams
  );
  const totalItems = parseInt(countRes.rows[0]?.count || "0", 10);

  // Data query with offset & limit
  const dataParams = [...queryParams, limit, offset];
  const limitIdx = queryParams.length + 1;
  const offsetIdx = queryParams.length + 2;

  const dataRes = await pool.query<TransactionRow>(
    `SELECT * FROM transactions
     WHERE ${whereClause}
     ORDER BY ${sortColumn} ${orderDirection}, id DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    dataParams
  );

  // 3. Map rows, apply user fallbacks if null/empty, and match against categories
  const data = dataRes.rows.map((row) => {
    const tx = mapRowToTransaction(row);

    if (!tx.recipientName || !tx.recipientName.trim()) {
      tx.recipientName = userName;
      tx.isFallbackRecipient = true;
    }

    if (!tx.address || !tx.address.trim()) {
      tx.address = userAddress;
      tx.isFallbackAddress = true;
    }

    if (categories.length > 0) {
      const match = categories.find((cat) => {
        const matchName = cat.recipientName
          ? cat.recipientName.trim().toLowerCase() === tx.recipientName?.trim().toLowerCase()
          : true;
        const matchAddr = cat.address
          ? (tx.address && (tx.address.toLowerCase().includes(cat.address.trim().toLowerCase()) || cat.address.trim().toLowerCase().includes(tx.address.toLowerCase())))
          : true;

        if (cat.recipientName && cat.address) return matchName && matchAddr;
        if (cat.recipientName) return matchName;
        if (cat.address) return matchAddr;
        return false;
      });

      if (match) {
        tx.categoryName = match.categoryName;
      }
    }

    return tx;
  });

  // 4. Compute unmapped category notification info
  const unmappedMap = new Map<string, UnmappedCategoryNotice>();
  for (const tx of data) {
    if (!tx.categoryName && tx.recipientName && tx.address) {
      const key = `${tx.recipientName.trim().toLowerCase()}|||${tx.address.trim().toLowerCase()}`;
      const existing = unmappedMap.get(key);
      if (existing) {
        existing.count++;
      } else {
        unmappedMap.set(key, {
          recipientName: tx.recipientName.trim(),
          address: tx.address.trim(),
          count: 1,
        });
      }
    }
  }

  return {
    data,
    totalItems,
    unmappedCategoriesInfo: Array.from(unmappedMap.values()),
  };
}

export async function getTransactionById(
  userId: string,
  id: string
): Promise<Transaction | null> {
  const res = await pool.query<TransactionRow>(
    `SELECT * FROM transactions WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL LIMIT 1`,
    [id, userId]
  );

  if (res.rows.length === 0 || !res.rows[0]) return null;
  return mapRowToTransaction(res.rows[0]);
}

export async function createTransaction(
  userId: string,
  data: Partial<Transaction>,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<Transaction> {
  const id = crypto.randomUUID();

  return withTransaction(async (client) => {
    if (data.transactionCode) {
      const dupCheck = await client.query<{ id: string }>(
        `SELECT id FROM transactions
         WHERE user_id = $1 AND transaction_code = $2 AND COALESCE(product_sequence, 1) = COALESCE($3, 1) AND deleted_at IS NULL
         LIMIT 1`,
        [userId, data.transactionCode, data.productSequence || 1]
      );
      if (dupCheck.rows.length > 0) {
        throw new Error(`DUPLICATE_TRANSACTION: Transaction code '${data.transactionCode}' with item sequence ${data.productSequence || 1} already exists.`);
      }
    }

    const res = await client.query<TransactionRow>(
      `INSERT INTO transactions (
        id, user_id, marketplace, transaction_code, transaction_type, transaction_date, store_name,
        product_sequence, product_name, product_qty, product_price, customer_number,
        customer_name, token_number, recipient_name, address, subtotal, seller_discount,
        platform_discount, shipping_cost, shipping_discount, shipping_insurance, cod_fee,
        voucher_discount, service_fee, total_payment, received_date, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, NOW(), NOW()
      ) RETURNING *`,
      [
        id,
        userId,
        data.marketplace || null,
        data.transactionCode || null,
        data.transactionType || null,
        data.transactionDate ? new Date(data.transactionDate) : null,
        data.storeName || null,
        data.productSequence || null,
        data.productName,
        data.productQty || null,
        data.productPrice || null,
        data.customerNumber || null,
        data.customerName || null,
        data.tokenNumber || null,
        data.recipientName || null,
        data.address || null,
        data.subtotal || null,
        data.sellerDiscount || null,
        data.platformDiscount || null,
        data.shippingCost || null,
        data.shippingDiscount || null,
        data.shippingInsurance || null,
        data.codFee || null,
        data.voucherDiscount || null,
        data.serviceFee || null,
        data.totalPayment || null,
        data.receivedDate || null,
      ]
    );

    const transaction = mapRowToTransaction(res.rows[0]!);

    await createAuditLog(
      {
        userId,
        action: "TRANSACTION_CREATE",
        module: "transactions",
        newData: transaction,
        ipAddress,
        userAgent,
      },
      client
    );

    return transaction;
  });
}

export interface RawBulkTransactionItem {
  "Market Place"?: string | null;
  marketplace?: string | null;
  transaction_code?: string | null;
  transaction_id?: string | null;
  transaction_type?: string | null;
  transaction_date?: string | null;
  store_name?: string | null;
  product_sequence?: number | string | null;
  product_name?: string | null;
  product_qty?: number | string | null;
  product_price?: number | string | null;
  customer_number?: string | null;
  customer_name?: string | null;
  token_number?: string | null;
  recipient_name?: string | null;
  address?: string | null;
  subtotal?: number | string | null;
  seller_discount?: number | string | null;
  platform_discount?: number | string | null;
  shipping_cost?: number | string | null;
  shipping_discount?: number | string | null;
  shipping_insurance?: number | string | null;
  cod_fee?: number | string | null;
  voucher_discount?: number | string | null;
  service_fee?: number | string | null;
  total_payment?: number | string | null;
  received_date?: string | null;
  [key: string]: unknown;
}

export async function createBulkTransactions(
  userId: string,
  items: RawBulkTransactionItem[],
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<{ insertedCount: number; skippedCount: number }> {
  if (!items || items.length === 0) {
    return { insertedCount: 0, skippedCount: 0 };
  }

  return withTransaction(async (client) => {
    let insertedCount = 0;
    let skippedCount = 0;

    for (const item of items) {
      const id = crypto.randomUUID();
      const marketplace = item["Market Place"] ?? item.marketplace ?? null;
      const transactionCode = item.transaction_code ?? item.transaction_id ?? null;
      const transactionType = item.transaction_type ?? null;
      const transactionDate = parseTransactionDate(item.transaction_date);
      const storeName = item.store_name ?? null;
      const productSequence = parseNum(item.product_sequence);
      const productName =
        String(item.product_name ?? item.store_name ?? "Marketplace Item").trim() ||
        "Marketplace Item";
      const productQty = parseNum(item.product_qty);
      const productPrice = parseNum(item.product_price);
      const customerNumber = item.customer_number ? String(item.customer_number) : null;
      const customerName = item.customer_name ? String(item.customer_name) : null;
      const tokenNumber = item.token_number ? String(item.token_number) : null;
      const recipientName = item.recipient_name ? String(item.recipient_name) : null;
      const address = item.address ? String(item.address) : null;
      const subtotal = parseNum(item.subtotal);
      const sellerDiscount = parseNum(item.seller_discount);
      const platformDiscount = parseNum(item.platform_discount);
      const shippingCost = parseNum(item.shipping_cost);
      const shippingDiscount = parseNum(item.shipping_discount);
      const shippingInsurance = parseNum(item.shipping_insurance);
      const codFee = parseNum(item.cod_fee);
      const voucherDiscount = parseNum(item.voucher_discount);
      const serviceFee = parseNum(item.service_fee);
      const totalPayment = parseNum(item.total_payment);
      const receivedDate = item.received_date ? String(item.received_date) : null;

      let res;
      if (transactionCode) {
        res = await client.query(
          `INSERT INTO transactions (
            id, user_id, marketplace, transaction_code, transaction_type, transaction_date, store_name,
            product_sequence, product_name, product_qty, product_price, customer_number,
            customer_name, token_number, recipient_name, address, subtotal, seller_discount,
            platform_discount, shipping_cost, shipping_discount, shipping_insurance, cod_fee,
            voucher_discount, service_fee, total_payment, received_date, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, NOW(), NOW()
          )
          ON CONFLICT (user_id, transaction_code, COALESCE(product_sequence, 1)) WHERE deleted_at IS NULL AND transaction_code IS NOT NULL
          DO NOTHING
          RETURNING id`,
          [
            id,
            userId,
            marketplace,
            transactionCode,
            transactionType,
            transactionDate,
            storeName,
            productSequence,
            productName,
            productQty,
            productPrice,
            customerNumber,
            customerName,
            tokenNumber,
            recipientName,
            address,
            subtotal,
            sellerDiscount,
            platformDiscount,
            shippingCost,
            shippingDiscount,
            shippingInsurance,
            codFee,
            voucherDiscount,
            serviceFee,
            totalPayment,
            receivedDate,
          ]
        );
      } else {
        res = await client.query(
          `INSERT INTO transactions (
            id, user_id, marketplace, transaction_code, transaction_type, transaction_date, store_name,
            product_sequence, product_name, product_qty, product_price, customer_number,
            customer_name, token_number, recipient_name, address, subtotal, seller_discount,
            platform_discount, shipping_cost, shipping_discount, shipping_insurance, cod_fee,
            voucher_discount, service_fee, total_payment, received_date, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, NOW(), NOW()
          )
          RETURNING id`,
          [
            id,
            userId,
            marketplace,
            transactionCode,
            transactionType,
            transactionDate,
            storeName,
            productSequence,
            productName,
            productQty,
            productPrice,
            customerNumber,
            customerName,
            tokenNumber,
            recipientName,
            address,
            subtotal,
            sellerDiscount,
            platformDiscount,
            shippingCost,
            shippingDiscount,
            shippingInsurance,
            codFee,
            voucherDiscount,
            serviceFee,
            totalPayment,
            receivedDate,
          ]
        );
      }

      if ((res.rowCount ?? 0) > 0) {
        insertedCount++;
      } else {
        skippedCount++;
      }
    }

    await createAuditLog(
      {
        userId,
        action: "TRANSACTION_BULK_CREATE",
        module: "transactions",
        newData: { insertedCount, skippedCount, totalItems: items.length },
        ipAddress,
        userAgent,
      },
      client
    );

    return { insertedCount, skippedCount };
  });
}

export async function updateTransaction(
  userId: string,
  id: string,
  data: Partial<Transaction>,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<Transaction | null> {
  const existing = await getTransactionById(userId, id);
  if (!existing) return null;

  return withTransaction(async (client) => {
    if (data.transactionCode && data.transactionCode !== existing.transactionCode) {
      const dupCheck = await client.query<{ id: string }>(
        `SELECT id FROM transactions
         WHERE user_id = $1 AND transaction_code = $2 AND COALESCE(product_sequence, 1) = COALESCE($3, 1) AND id != $4 AND deleted_at IS NULL
         LIMIT 1`,
        [userId, data.transactionCode, data.productSequence || existing.productSequence || 1, id]
      );
      if (dupCheck.rows.length > 0) {
        throw new Error(`DUPLICATE_TRANSACTION: Transaction code '${data.transactionCode}' with item sequence ${data.productSequence || existing.productSequence || 1} already exists.`);
      }
    }

    const res = await client.query<TransactionRow>(
      `UPDATE transactions SET
        marketplace = COALESCE($1, marketplace),
        transaction_code = COALESCE($2, transaction_code),
        transaction_type = COALESCE($3, transaction_type),
        transaction_date = COALESCE($4, transaction_date),
        store_name = COALESCE($5, store_name),
        product_sequence = COALESCE($6, product_sequence),
        product_name = COALESCE($7, product_name),
        product_qty = COALESCE($8, product_qty),
        product_price = COALESCE($9, product_price),
        customer_number = COALESCE($10, customer_number),
        customer_name = COALESCE($11, customer_name),
        token_number = COALESCE($12, token_number),
        recipient_name = COALESCE($13, recipient_name),
        address = COALESCE($14, address),
        subtotal = COALESCE($15, subtotal),
        seller_discount = COALESCE($16, seller_discount),
        platform_discount = COALESCE($17, platform_discount),
        shipping_cost = COALESCE($18, shipping_cost),
        shipping_discount = COALESCE($19, shipping_discount),
        shipping_insurance = COALESCE($20, shipping_insurance),
        cod_fee = COALESCE($21, cod_fee),
        voucher_discount = COALESCE($22, voucher_discount),
        service_fee = COALESCE($23, service_fee),
        total_payment = COALESCE($24, total_payment),
        received_date = COALESCE($25, received_date),
        updated_at = NOW()
       WHERE id = $26 AND user_id = $27 AND deleted_at IS NULL
       RETURNING *`,
      [
        data.marketplace ?? null,
        data.transactionCode ?? null,
        data.transactionType ?? null,
        data.transactionDate ? new Date(data.transactionDate) : null,
        data.storeName ?? null,
        data.productSequence ?? null,
        data.productName ?? null,
        data.productQty ?? null,
        data.productPrice ?? null,
        data.customerNumber ?? null,
        data.customerName ?? null,
        data.tokenNumber ?? null,
        data.recipientName ?? null,
        data.address ?? null,
        data.subtotal ?? null,
        data.sellerDiscount ?? null,
        data.platformDiscount ?? null,
        data.shippingCost ?? null,
        data.shippingDiscount ?? null,
        data.shippingInsurance ?? null,
        data.codFee ?? null,
        data.voucherDiscount ?? null,
        data.serviceFee ?? null,
        data.totalPayment ?? null,
        data.receivedDate ?? null,
        id,
        userId,
      ]
    );

    if (res.rows.length === 0 || !res.rows[0]) return null;
    const updated = mapRowToTransaction(res.rows[0]);

    await createAuditLog(
      {
        userId,
        action: "TRANSACTION_UPDATE",
        module: "transactions",
        oldData: existing,
        newData: updated,
        ipAddress,
        userAgent,
      },
      client
    );

    return updated;
  });
}

export async function softDeleteTransaction(
  userId: string,
  id: string,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<boolean> {
  const existing = await getTransactionById(userId, id);
  if (!existing) return false;

  return withTransaction(async (client) => {
    const res = await client.query(
      `UPDATE transactions SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [id, userId]
    );

    if ((res.rowCount ?? 0) === 0) return false;

    await createAuditLog(
      {
        userId,
        action: "TRANSACTION_DELETE",
        module: "transactions",
        oldData: existing,
        ipAddress,
        userAgent,
      },
      client
    );

    return true;
  });
}
