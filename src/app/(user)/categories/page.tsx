"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { H1, P } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DataTable, Column } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { AlertModal } from "@/components/ui/AlertModal";
import { Category } from "@/features/categories/types";
import { apiClient } from "@/lib/http/api-client";
import { PageSize } from "@/lib/http/pagination";

export default function CategoriesPage() {
  const [data, setData] = useState<Category[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [search, setSearch] = useState("");
  const [sortColumn, setSortColumn] = useState("categoryName");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [isLoading, setIsLoading] = useState(true);

  // Modals state
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    categoryName: "",
    recipientName: "",
    accountNumber: "",
    address: "",
  });

  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        sort: sortColumn,
        order: sortOrder,
        ...(search ? { search } : {}),
      });

      const res = await apiClient<Category[]>(`/api/categories?${params.toString()}`);
      setData(res.data || []);
      const meta = res.meta as { totalItems?: number };
      setTotalItems(meta?.totalItems || 0);
    } catch {
      setData([]);
      setTotalItems(0);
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

        const res = await apiClient<Category[]>(`/api/categories?${params.toString()}`);
        if (!ignore) {
          setData(res.data || []);
          const meta = res.meta as { totalItems?: number };
          setTotalItems(meta?.totalItems || 0);
        }
      } catch {
        if (!ignore) {
          setData([]);
          setTotalItems(0);
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    loadData();
    return () => {
      ignore = true;
    };
  }, [page, pageSize, sortColumn, sortOrder, search]);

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
    setSelectedCategory(null);
    setFormError(null);
    setFormData({
      categoryName: "",
      recipientName: "",
      accountNumber: "",
      address: "",
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (cat: Category) => {
    setSelectedCategory(cat);
    setFormError(null);
    setFormData({
      categoryName: cat.categoryName || "",
      recipientName: cat.recipientName || "",
      accountNumber: cat.accountNumber || "",
      address: cat.address || "",
    });
    setIsFormOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.categoryName.trim()) {
      setFormError("Category Name is required.");
      return;
    }

    setIsMutating(true);

    try {
      const payload = {
        categoryName: formData.categoryName.trim(),
        recipientName: formData.recipientName.trim() || undefined,
        accountNumber: formData.accountNumber.trim() || undefined,
        address: formData.address.trim() || undefined,
      };

      if (selectedCategory) {
        await apiClient(`/api/categories/${selectedCategory.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiClient("/api/categories", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setIsFormOpen(false);
      fetchCategories();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError("Failed to save category.");
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCategory) return;
    setIsMutating(true);
    try {
      await apiClient(`/api/categories/${selectedCategory.id}`, {
        method: "DELETE",
      });
      setIsDeleteOpen(false);
      fetchCategories();
    } catch {
      // Error handled by apiClient
    } finally {
      setIsMutating(false);
    }
  };

  const columns: Column<Category>[] = [
    {
      key: "categoryName",
      header: "Category Name",
      sortable: true,
      render: (cat) => (
        <span className="inline-flex items-center rounded-md bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 border border-purple-200">
          {cat.categoryName}
        </span>
      ),
    },
    {
      key: "recipientName",
      header: "Recipient Name",
      sortable: true,
      render: (cat) => cat.recipientName || "-",
    },
    {
      key: "accountNumber",
      header: "Account Number",
      sortable: true,
      render: (cat) =>
        cat.accountNumber ? (
          <span className="font-mono text-xs text-[var(--color-primary)] font-medium">
            {cat.accountNumber}
          </span>
        ) : (
          "-"
        ),
    },
    {
      key: "address",
      header: "Address",
      sortable: true,
      render: (cat) => (
        <span className="text-xs text-[var(--color-ink)] block max-w-[200px] md:max-w-[280px] truncate" title={cat.address || undefined}>
          {cat.address || "-"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Created At",
      sortable: true,
      render: (cat) => (cat.createdAt ? new Date(cat.createdAt).toLocaleDateString("id-ID") : "-"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (cat) => (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleOpenEdit(cat)}>
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setSelectedCategory(cat);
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
            <H1>Categories Master Data</H1>
            <P className="text-sm text-[var(--color-muted)]">
              Manage category mappings and master rules for transaction auto-categorization
            </P>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="primary" onClick={handleOpenCreate}>
              + Create Category
            </Button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex items-center gap-4">
          <div className="w-full max-w-xs">
            <Input
              placeholder="Search category, recipient, address..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {/* Categories Table */}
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

        {/* Form Modal (Create / Edit) */}
        <Modal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          title={selectedCategory ? "Edit Category" : "New Category"}
        >
          <form onSubmit={handleSaveForm} className="space-y-4">
            {formError && (
              <div className="rounded-md bg-red-50 p-3 text-xs font-medium text-red-800 border border-red-200">
                {formError}
              </div>
            )}

            <Input
              label="Category Name"
              placeholder="e.g. Graha, PLN, Operational"
              value={formData.categoryName}
              onChange={(e) => setFormData({ ...formData, categoryName: e.target.value })}
              required
            />
            <Input
              label="Recipient Name"
              placeholder="e.g. Zaenal Alfian"
              value={formData.recipientName}
              onChange={(e) => setFormData({ ...formData, recipientName: e.target.value })}
            />
            <Input
              label="Account Number (No. Rekening/Customer)"
              placeholder="e.g. 1234567890"
              value={formData.accountNumber}
              onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
            />
            <Input
              label="Address / Region"
              placeholder="e.g. Karawang, Jawa Barat"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />

            <div className="flex justify-end gap-3 pt-3 border-t border-[var(--color-border)]">
              <Button variant="outline" size="sm" onClick={() => setIsFormOpen(false)} disabled={isMutating}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isMutating}>
                Save Category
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
          title="Delete Category"
          message={`Are you sure you want to delete category "${selectedCategory?.categoryName}"? This action cannot be undone.`}
          confirmLabel="Delete"
          isLoading={isMutating}
        />
      </div>
    </PageContainer>
  );
}
