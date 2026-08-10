"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { H1, P } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DataTable, Column } from "@/components/ui/DataTable";
import { AlertModal } from "@/components/ui/AlertModal";
import { SessionSummary } from "@/features/sessions/queries";
import { apiClient } from "@/lib/http/api-client";
import { PageSize } from "@/lib/http/pagination";

export default function AdminSessionsPage() {
  const [data, setData] = useState<SessionSummary[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [selectedSession, setSelectedSession] = useState<SessionSummary | null>(null);
  const [isRevokeOpen, setIsRevokeOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        ...(search ? { search } : {}),
      });

      const res = await apiClient<SessionSummary[]>(`/api/admin/sessions?${params.toString()}`);
      setData(res.data || []);
      const meta = res.meta as { totalItems?: number };
      setTotalItems(meta?.totalItems || 0);
    } catch {
      setData([]);
      setTotalItems(0);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    let ignore = false;
    async function loadData() {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(pageSize),
          ...(search ? { search } : {}),
        });

        const res = await apiClient<SessionSummary[]>(`/api/admin/sessions?${params.toString()}`);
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
  }, [page, pageSize, search]);

  const handleRevoke = async () => {
    if (!selectedSession) return;
    setIsMutating(true);
    try {
      await apiClient(`/api/admin/sessions/${selectedSession.id}`, {
        method: "DELETE",
      });
      setIsRevokeOpen(false);
      fetchSessions();
    } catch {
      // Error handled by apiClient
    } finally {
      setIsMutating(false);
    }
  };

  const columns: Column<SessionSummary>[] = [
    {
      key: "id",
      header: "Session ID",
      render: (s) => <span className="font-mono text-xs text-[var(--color-muted)]">{s.id.slice(0, 8)}...</span>,
    },
    {
      key: "userEmail",
      header: "User",
      render: (s) => (
        <div>
          <p className="font-medium text-xs text-[var(--color-ink)]">{s.userName}</p>
          <p className="text-xs text-[var(--color-muted)]">{s.userEmail}</p>
        </div>
      ),
    },
    {
      key: "authMethod",
      header: "Method",
      render: (s) => <span className="capitalize text-xs font-semibold">{s.authMethod}</span>,
    },
    {
      key: "ipAddress",
      header: "IP Address",
      render: (s) => s.ipAddress || "-",
    },
    {
      key: "lastSeenAt",
      header: "Last Seen",
      render: (s) => new Date(s.lastSeenAt).toLocaleString("id-ID"),
    },
    {
      key: "state",
      header: "State",
      render: (s) => {
        const badgeStyles = {
          active: "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/30",
          revoked: "bg-[var(--color-danger)]/10 text-[var(--color-danger)] border-[var(--color-danger)]/30",
          expired: "bg-[var(--color-muted)]/10 text-[var(--color-muted)] border-[var(--color-muted)]/30",
        };
        return (
          <span className={`px-2 py-0.5 text-xs font-bold rounded border uppercase ${badgeStyles[s.state]}`}>
            {s.state}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (s) =>
        s.state === "active" ? (
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setSelectedSession(s);
              setIsRevokeOpen(true);
            }}
          >
            Revoke Session
          </Button>
        ) : (
          <span className="text-xs text-[var(--color-muted)]">-</span>
        ),
    },
  ];

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="border-b border-[var(--color-border)] pb-4">
          <H1>Session Registry</H1>
          <P className="text-sm text-[var(--color-muted)]">
            Monitor active sessions and revoke compromised devices
          </P>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-full max-w-xs">
            <Input
              placeholder="Search user or IP address..."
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
          isLoading={isLoading}
        />

        {selectedSession && (
          <AlertModal
            isOpen={isRevokeOpen}
            onClose={() => setIsRevokeOpen(false)}
            onConfirm={handleRevoke}
            type="confirm-delete"
            title="Revoke Application Session"
            message={`Are you sure you want to revoke session ${selectedSession.id.slice(0, 8)} for ${selectedSession.userEmail}? The user will be immediately required to sign in again.`}
            confirmLabel="Revoke Session"
            isLoading={isMutating}
          />
        )}
      </div>
    </PageContainer>
  );
}
