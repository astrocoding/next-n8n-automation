"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { H1, P } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DataTable, Column } from "@/components/ui/DataTable";
import { AlertModal } from "@/components/ui/AlertModal";
import { UserSummary } from "@/features/users/queries";
import { apiClient } from "@/lib/http/api-client";
import { PageSize } from "@/lib/http/pagination";

export default function AdminUsersPage() {
  const [data, setData] = useState<UserSummary[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [search, setSearch] = useState("");
  const [sortColumn, setSortColumn] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [isLoading, setIsLoading] = useState(true);

  const [selectedUser, setSelectedUser] = useState<UserSummary | null>(null);
  const [targetStatus, setTargetStatus] = useState<"active" | "inactive" | "blocked" | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        sort: sortColumn,
        order: sortOrder,
        ...(search ? { search } : {}),
      });

      const res = await apiClient<UserSummary[]>(`/api/admin/users?${params.toString()}`);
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

        const res = await apiClient<UserSummary[]>(`/api/admin/users?${params.toString()}`);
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

  const handleStatusChange = async () => {
    if (!selectedUser || !targetStatus) return;
    setIsMutating(true);
    try {
      await apiClient(`/api/admin/users/${selectedUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: targetStatus, reason: "admin_status_update" }),
      });
      setIsModalOpen(false);
      fetchUsers();
    } catch {
      // Error handled by apiClient
    } finally {
      setIsMutating(false);
    }
  };

  const columns: Column<UserSummary>[] = [
    {
      key: "id",
      header: "ID",
      render: (u) => <span className="font-mono text-xs text-[var(--color-muted)]">{u.id.slice(0, 8)}...</span>,
    },
    {
      key: "name",
      header: "Name",
      sortable: true,
      render: (u) => <span className="font-semibold text-[var(--color-ink)]">{u.name}</span>,
    },
    {
      key: "email",
      header: "Email",
      sortable: true,
      render: (u) => u.email,
    },
    {
      key: "role",
      header: "Role",
      sortable: true,
      render: (u) => (
        <span
          className={`px-2 py-0.5 text-xs font-semibold rounded ${
            u.role === "superadmin"
              ? "bg-[var(--color-secondary)] text-white"
              : "bg-[var(--color-bg)] text-[var(--color-ink)] border border-[var(--color-border)]"
          }`}
        >
          {u.role}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (u) => {
        const badgeStyles = {
          active: "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/30",
          inactive: "bg-[var(--color-warning)]/10 text-[var(--color-warning)] border-[var(--color-warning)]/30",
          blocked: "bg-[var(--color-danger)]/10 text-[var(--color-danger)] border-[var(--color-danger)]/30",
        };
        return (
          <span className={`px-2.5 py-0.5 text-xs font-bold rounded border uppercase ${badgeStyles[u.status]}`}>
            {u.status}
          </span>
        );
      },
    },
    {
      key: "createdAt",
      header: "Created At",
      sortable: true,
      render: (u) => new Date(u.createdAt).toLocaleDateString("id-ID"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (u) => (
        <div className="flex items-center gap-2">
          {u.status !== "active" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedUser(u);
                setTargetStatus("active");
                setIsModalOpen(true);
              }}
            >
              Activate
            </Button>
          )}
          {u.status !== "inactive" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedUser(u);
                setTargetStatus("inactive");
                setIsModalOpen(true);
              }}
            >
              Deactivate
            </Button>
          )}
          {u.status !== "blocked" && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setSelectedUser(u);
                setTargetStatus("blocked");
                setIsModalOpen(true);
              }}
            >
              Block User
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="border-b border-[var(--color-border)] pb-4">
          <H1>User Management</H1>
          <P className="text-sm text-[var(--color-muted)]">
            Manage user accounts, roles, and security lockout statuses
          </P>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-full max-w-xs">
            <Input
              placeholder="Search user name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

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
          onSortChange={(col) => {
            if (sortColumn === col) {
              setSortOrder(sortOrder === "asc" ? "desc" : "asc");
            } else {
              setSortColumn(col);
              setSortOrder("asc");
            }
            setPage(1);
          }}
          isLoading={isLoading}
        />

        {selectedUser && targetStatus && (
          <AlertModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onConfirm={handleStatusChange}
            type={targetStatus === "blocked" ? "confirm-delete" : "warning"}
            title={`Change Status to ${targetStatus.toUpperCase()}`}
            message={
              targetStatus === "blocked"
                ? `Blocking user ${selectedUser.email} will immediately revoke all of their active sessions and prevent future access.`
                : `Are you sure you want to change status of ${selectedUser.email} to ${targetStatus}?`
            }
            confirmLabel={targetStatus === "blocked" ? "Block User" : "Confirm"}
            isLoading={isMutating}
          />
        )}
      </div>
    </PageContainer>
  );
}
