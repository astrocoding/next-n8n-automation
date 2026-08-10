"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { H1, P } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DataTable, Column } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { AlertModal } from "@/components/ui/AlertModal";
import { Transaction, UnmappedCategoryNotice } from "@/features/transactions/types";
import { apiClient } from "@/lib/http/api-client";
import { PageSize } from "@/lib/http/pagination";
import { RetrieveButton } from "@/components/ui/RetrieveButton";

export default function TransactionsPage() {
  const [data, setData] = useState<Transaction[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [unmappedInfo, setUnmappedInfo] = useState<UnmappedCategoryNotice[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [search, setSearch] = useState("");
  const [sortColumn, setSortColumn] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [isLoading, setIsLoading] = useState(true);

  // Modals state
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    productName: "",
    transactionCode: "",
    marketplace: "",
    recipientName: "",
    totalPayment: "",
    productPrice: "",
    productQty: "1",
    storeName: "",
    address: "",
  });

  const fetchTransactions = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        sort: sortColumn,
        order: sortOrder,
        ...(search ? { search } : {}),
      });

      const res = await apiClient<Transaction[]>(`/api/transactions?${params.toString()}`);
      setData(res.data || []);
      const meta = res.meta as { totalItems?: number; unmappedCategoriesInfo?: UnmappedCategoryNotice[] };
      setTotalItems(meta?.totalItems || 0);
      setUnmappedInfo(meta?.unmappedCategoriesInfo || []);
    } catch {
      setData([]);
      setTotalItems(0);
      setUnmappedInfo([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, sortColumn, sortOrder, search]);

  useEffect(() => {
    let ignore = false;
    async function loadData() {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(pageSize),
          sort: sortColumn,
          order: sortOrder,
          ...(search ? { search } : {}),
        });

        const res = await apiClient<Transaction[]>(`/api/transactions?${params.toString()}`);
        if (!ignore) {
          setData(res.data || []);
          const meta = res.meta as { totalItems?: number; unmappedCategoriesInfo?: UnmappedCategoryNotice[] };
          setTotalItems(meta?.totalItems || 0);
          setUnmappedInfo(meta?.unmappedCategoriesInfo || []);
        }
      } catch {
        if (!ignore) {
          setData([]);
          setTotalItems(0);
          setUnmappedInfo([]);
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    loadData();

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource("/api/notifications/stream");
      eventSource.addEventListener("notification", (e: MessageEvent) => {
        try {
          const notif = JSON.parse(e.data);
          if (
            notif.type === "transaction_bulk" ||
            notif.type === "transaction" ||
            (typeof notif.title === "string" && notif.title.toLowerCase().includes("transaction"))
          ) {
            fetchTransactions();
          }
        } catch {
          // Ignore parse error
        }
      });
    } catch {
      // EventSource failed
    }

    return () => {
      ignore = true;
      if (eventSource) eventSource.close();
    };
  }, [page, pageSize, sortColumn, sortOrder, search, fetchTransactions]);

  const handleSortChange = (colKey: string) => {
    if (sortColumn === colKey) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(colKey);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const handleOpenCreate = () => {
    setSelectedTx(null);
    setFormData({
      productName: "",
      transactionCode: "",
      marketplace: "",
      recipientName: "",
      totalPayment: "",
      productPrice: "",
      productQty: "1",
      storeName: "",
      address: "",
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (tx: Transaction) => {
    setSelectedTx(tx);
    setFormData({
      productName: tx.productName || "",
      transactionCode: tx.transactionCode || "",
      marketplace: tx.marketplace || "",
      recipientName: tx.recipientName || "",
      totalPayment: tx.totalPayment ? String(tx.totalPayment) : "",
      productPrice: tx.productPrice ? String(tx.productPrice) : "",
      productQty: tx.productQty ? String(tx.productQty) : "1",
      storeName: tx.storeName || "",
      address: tx.address || "",
    });
    setIsFormOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsMutating(true);

    try {
      const payload = {
        productName: formData.productName,
        transactionCode: formData.transactionCode || undefined,
        marketplace: formData.marketplace || undefined,
        recipientName: formData.recipientName || undefined,
        totalPayment: formData.totalPayment ? parseFloat(formData.totalPayment) : undefined,
        productPrice: formData.productPrice ? parseFloat(formData.productPrice) : undefined,
        productQty: formData.productQty ? parseFloat(formData.productQty) : undefined,
        storeName: formData.storeName || undefined,
        address: formData.address || undefined,
      };

      if (selectedTx) {
        await apiClient(`/api/transactions/${selectedTx.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiClient("/api/transactions", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setIsFormOpen(false);
      fetchTransactions();
    } catch {
      // Error handled by apiClient
    } finally {
      setIsMutating(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTx) return;
    setIsMutating(true);
    try {
      await apiClient(`/api/transactions/${selectedTx.id}`, {
        method: "DELETE",
      });
      setIsDeleteOpen(false);
      fetchTransactions();
    } catch {
      // Error handled by apiClient
    } finally {
      setIsMutating(false);
    }
  };

  const columns: Column<Transaction>[] = [
    {
      key: "transactionCode",
      header: "Transaction Code",
      sortable: true,
      render: (tx) => (
        <span className="font-mono text-xs font-semibold text-[var(--color-primary)]">
          {tx.transactionCode || tx.id.slice(0, 8)}
        </span>
      ),
    },
    {
      key: "marketplace",
      header: "Market Place",
      sortable: true,
      render: (tx) => tx.marketplace || "-",
    },
    {
      key: "categoryName",
      header: "Category",
      render: (tx) =>
        tx.categoryName ? (
          <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-0.5 text-xs font-semibold text-purple-700 border border-purple-200">
            {tx.categoryName}
          </span>
        ) : (
          <span className="text-xs text-[var(--color-muted)]">-</span>
        ),
    },
    {
      key: "transactionDate",
      header: "Transaction Date",
      sortable: true,
      render: (tx) => (tx.transactionDate ? new Date(tx.transactionDate).toLocaleDateString("id-ID") : "-"),
    },
    {
      key: "productName",
      header: "Product Name",
      sortable: true,
      render: (tx) => (
        <span
          className="font-medium text-[var(--color-ink)] block max-w-[240px] md:max-w-[300px] truncate"
          title={tx.productName}
        >
          {tx.productName}
        </span>
      ),
    },
    {
      key: "recipientName",
      header: "Recipient Name",
      sortable: true,
      render: (tx) => (
        <div className="flex items-center gap-1">
          <span>{tx.recipientName || "-"}</span>
          {tx.isFallbackRecipient && (
            <span className="text-[10px] text-[var(--color-muted)] bg-gray-100 px-1 rounded border" title="Profile Fallback">
              User
            </span>
          )}
        </div>
      ),
    },
    {
      key: "totalPayment",
      header: "Total Payment",
      sortable: true,
      render: (tx) => (tx.totalPayment !== null && tx.totalPayment !== undefined ? `Rp ${tx.totalPayment.toLocaleString("id-ID")}` : "-"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (tx) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedTx(tx);
              setIsDetailOpen(true);
            }}
          >
            View
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleOpenEdit(tx)}>
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setSelectedTx(tx);
              setIsDeleteOpen(true);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-4">
          <div>
            <H1>Transactions</H1>
            <P className="text-sm text-[var(--color-muted)]">
              View and manage your purchase transactions
            </P>
          </div>
          <div className="flex items-center gap-3">
            <RetrieveButton variant="outline" size="md" onSuccess={fetchTransactions} />
            <Button variant="primary" onClick={handleOpenCreate}>
              + Create Transaction
            </Button>
          </div>
        </div>

        {/* Informational Unmapped Categories Banner */}
        {unmappedInfo.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="font-semibold text-amber-900">
                Informasi Kategori: Terdapat {unmappedInfo.length} kombinasi Recipient Name & Alamat transaksi yang perlu dimasukkan ke dalam Categories.
              </p>
              <p className="text-amber-700 mt-0.5">
                Contoh: Recipient &quot;{unmappedInfo[0]?.recipientName}&quot; ({unmappedInfo[0]?.address || "Default Profile Address"}) belum memiliki pencocokan kategori.
              </p>
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex items-center gap-4">
          <div className="w-full max-w-xs">
            <Input
              placeholder="Search code, product, recipient..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {/* Transactions Table */}
        <DataTable
          columns={columns}
          data={data}
          totalItems={totalItems}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          sortColumn={sortColumn}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
          isLoading={isLoading}
        />

        {/* Comprehensive Transaction Detail Modal */}
        {selectedTx && (
          <Modal
            isOpen={isDetailOpen}
            onClose={() => setIsDetailOpen(false)}
            title="Complete Transaction Details"
            maxWidth="xl"
          >
            <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
              {/* Header Info Banner */}
              <div className="rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">Total Payment</span>
                  <p className="text-2xl font-bold text-[var(--color-primary)]">
                    {selectedTx.totalPayment !== null && selectedTx.totalPayment !== undefined
                      ? `Rp ${selectedTx.totalPayment.toLocaleString("id-ID")}`
                      : "-"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedTx.categoryName && (
                    <span className="inline-flex items-center rounded-md bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 border border-purple-200">
                      Category: {selectedTx.categoryName}
                    </span>
                  )}
                  {selectedTx.marketplace && (
                    <span className="inline-flex items-center rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 border border-blue-200">
                      {selectedTx.marketplace}
                    </span>
                  )}
                  {selectedTx.transactionType && (
                    <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                      {selectedTx.transactionType}
                    </span>
                  )}
                </div>
              </div>

              {/* Section 1: Order Metadata */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)] mb-3 pb-1 border-b border-[var(--color-border)]">
                  Order Metadata & Header
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Transaction Code (No. Pesanan)</span>
                    <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
                      {selectedTx.transactionCode || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Category Name</span>
                    <span className="font-semibold text-purple-700">{selectedTx.categoryName || "Uncategorized"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Internal System ID</span>
                    <span className="font-mono text-xs font-semibold text-[var(--color-ink)] break-all">{selectedTx.id}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">User ID</span>
                    <span className="font-mono text-xs text-[var(--color-ink)] break-all">{selectedTx.userId}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Transaction Date</span>
                    <span className="font-medium text-[var(--color-ink)]">
                      {selectedTx.transactionDate ? new Date(selectedTx.transactionDate).toLocaleString("id-ID") : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Received Date</span>
                    <span className="font-medium text-[var(--color-ink)]">{selectedTx.receivedDate || "-"}</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Product & Items */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)] mb-3 pb-1 border-b border-[var(--color-border)]">
                  Product & Item Details
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div className="sm:col-span-2">
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Product Name</span>
                    <span className="font-semibold text-[var(--color-ink)]">{selectedTx.productName}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Product Sequence (#)</span>
                    <span>{selectedTx.productSequence ?? "-"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Product Qty</span>
                    <span>{selectedTx.productQty ?? "-"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Product Price</span>
                    <span className="font-medium">
                      {selectedTx.productPrice !== null && selectedTx.productPrice !== undefined
                        ? `Rp ${selectedTx.productPrice.toLocaleString("id-ID")}`
                        : "-"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 3: Customer & Recipient Info */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)] mb-3 pb-1 border-b border-[var(--color-border)]">
                  Recipient & Token Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Recipient Name</span>
                    <span className="font-medium text-[var(--color-ink)] flex items-center gap-1.5">
                      {selectedTx.recipientName || "-"}
                      {selectedTx.isFallbackRecipient && (
                        <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          Profile Fallback
                        </span>
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Customer Name</span>
                    <span>{selectedTx.customerName || "-"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Customer Number</span>
                    <span className="font-mono text-xs">{selectedTx.customerNumber || "-"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Token Number (PLN)</span>
                    <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
                      {selectedTx.tokenNumber || "-"}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-xs text-[var(--color-muted)] block font-medium">Shipping Address</span>
                    <div className="text-xs text-[var(--color-ink)] bg-gray-50 p-2.5 rounded border border-[var(--color-border)] mt-1 whitespace-pre-wrap flex items-start justify-between">
                      <span>{selectedTx.address || "-"}</span>
                      {selectedTx.isFallbackAddress && (
                        <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 ml-2 shrink-0">
                          Profile Fallback
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Financial Breakdown & Discounts */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)] mb-3 pb-1 border-b border-[var(--color-border)]">
                  Financial Breakdown & Fees
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-gray-50 p-3 rounded-lg border border-[var(--color-border)]">
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Subtotal</span>
                    <span className="font-semibold text-gray-800">
                      {selectedTx.subtotal !== null && selectedTx.subtotal !== undefined ? `Rp ${selectedTx.subtotal.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Seller Discount</span>
                    <span className="text-emerald-600 font-medium">
                      {selectedTx.sellerDiscount !== null && selectedTx.sellerDiscount !== undefined ? `Rp ${selectedTx.sellerDiscount.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Platform Discount</span>
                    <span className="text-emerald-600 font-medium">
                      {selectedTx.platformDiscount !== null && selectedTx.platformDiscount !== undefined ? `Rp ${selectedTx.platformDiscount.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Voucher Discount</span>
                    <span className="text-emerald-600 font-medium">
                      {selectedTx.voucherDiscount !== null && selectedTx.voucherDiscount !== undefined ? `Rp ${selectedTx.voucherDiscount.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Shipping Cost</span>
                    <span className="font-medium">
                      {selectedTx.shippingCost !== null && selectedTx.shippingCost !== undefined ? `Rp ${selectedTx.shippingCost.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Shipping Discount</span>
                    <span className="text-emerald-600 font-medium">
                      {selectedTx.shippingDiscount !== null && selectedTx.shippingDiscount !== undefined ? `Rp ${selectedTx.shippingDiscount.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Shipping Insurance</span>
                    <span>
                      {selectedTx.shippingInsurance !== null && selectedTx.shippingInsurance !== undefined ? `Rp ${selectedTx.shippingInsurance.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">COD Fee</span>
                    <span>
                      {selectedTx.codFee !== null && selectedTx.codFee !== undefined ? `Rp ${selectedTx.codFee.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)] block font-medium">Service Fee</span>
                    <span>
                      {selectedTx.serviceFee !== null && selectedTx.serviceFee !== undefined ? `Rp ${selectedTx.serviceFee.toLocaleString("id-ID")}` : "-"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Modal>
        )}

        {/* Form Modal (Create / Edit) */}
        <Modal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          title={selectedTx ? "Edit Transaction" : "New Transaction"}
        >
          <form onSubmit={handleSaveForm} className="space-y-4">
            <Input
              label="Transaction Code (No. Pesanan)"
              placeholder="e.g. 260803D9NR5JX4"
              value={formData.transactionCode}
              onChange={(e) => setFormData({ ...formData, transactionCode: e.target.value })}
            />
            <Input
              label="Product Name"
              value={formData.productName}
              onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Marketplace"
                placeholder="Tokopedia, Shopee, etc."
                value={formData.marketplace}
                onChange={(e) => setFormData({ ...formData, marketplace: e.target.value })}
              />
              <Input
                label="Store Name"
                value={formData.storeName}
                onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Recipient Name"
                value={formData.recipientName}
                onChange={(e) => setFormData({ ...formData, recipientName: e.target.value })}
              />
              <Input
                label="Total Payment (Rp)"
                type="number"
                value={formData.totalPayment}
                onChange={(e) => setFormData({ ...formData, totalPayment: e.target.value })}
              />
            </div>
            <Input
              label="Shipping Address"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
            <div className="flex justify-end gap-3 pt-3">
              <Button variant="outline" size="sm" onClick={() => setIsFormOpen(false)} disabled={isMutating}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isMutating}>
                Save Transaction
              </Button>
            </div>
          </form>
        </Modal>

        {/* Delete Confirmation AlertModal */}
        <AlertModal
          isOpen={isDeleteOpen}
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={handleDelete}
          type="confirm-delete"
          title="Delete Transaction"
          message="Are you sure you want to delete this transaction? This action cannot be undone."
          confirmLabel="Delete"
          isLoading={isMutating}
        />
      </div>
    </PageContainer>
  );
}
