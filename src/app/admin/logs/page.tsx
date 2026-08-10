"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { H1, P } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DataTable, Column } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { apiClient } from "@/lib/http/api-client";
import { PageSize } from "@/lib/http/pagination";

export interface AuditLogItem {
  id: string;
  userId: string | null;
  userEmail: string;
  action: string;
  module: string;
  oldData: unknown;
  newData: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export default function AdminLogsPage() {
  const [data, setData] = useState<AuditLogItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const fetchLogs = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        ...(search ? { search } : {}),
      });

      const res = await apiClient<AuditLogItem[]>(`/api/admin/logs?${params.toString()}`);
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
    async function loadLogs() {
      await fetchLogs();
    }
    loadLogs().then(() => {
      if (ignore) return;
    });
    return () => {
      ignore = true;
    };
  }, [fetchLogs]);

  const columns: Column<AuditLogItem>[] = [
    {
      key: "id",
      header: "Log ID",
      render: (log) => <span className="font-mono text-xs text-[var(--color-muted)]">{log.id.slice(0, 8)}...</span>,
    },
    {
      key: "action",
      header: "Action",
      render: (log) => <span className="font-mono font-semibold text-xs text-[var(--color-secondary)]">{log.action}</span>,
    },
    {
      key: "module",
      header: "Module",
      render: (log) => <span className="text-xs uppercase font-semibold text-[var(--color-muted)]">{log.module}</span>,
    },
    {
      key: "userEmail",
      header: "User",
      render: (log) => log.userEmail,
    },
    {
      key: "ipAddress",
      header: "IP Address",
      render: (log) => log.ipAddress || "-",
    },
    {
      key: "createdAt",
      header: "Timestamp",
      render: (log) => new Date(log.createdAt).toLocaleString("id-ID"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (log) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSelectedLog(log);
            setIsDetailOpen(true);
          }}
        >
          Inspect JSON
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="border-b border-[var(--color-border)] pb-4">
          <H1>Audit Logs</H1>
          <P className="text-sm text-[var(--color-muted)]">
            Comprehensive immutable record of all security and business events
          </P>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-full max-w-xs">
            <Input
              placeholder="Search action, module, or email..."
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

        {selectedLog && (
          <Modal
            isOpen={isDetailOpen}
            onClose={() => setIsDetailOpen(false)}
            title={`Audit Event: ${selectedLog.action}`}
            maxWidth="xl"
          >
            <div className="space-y-4 text-xs font-mono">
              <div className="grid grid-cols-2 gap-2 text-sm font-sans pb-3 border-b border-[var(--color-border)]">
                <div>
                  <span className="text-xs text-[var(--color-muted)] uppercase">User</span>
                  <p className="font-semibold">{selectedLog.userEmail}</p>
                </div>
                <div>
                  <span className="text-xs text-[var(--color-muted)] uppercase">IP Address</span>
                  <p>{selectedLog.ipAddress || "-"}</p>
                </div>
              </div>

              <div>
                <span className="text-xs font-sans text-[var(--color-muted)] uppercase">Old Data</span>
                <pre className="mt-1 max-h-48 overflow-auto rounded bg-[var(--color-bg)] p-3 text-xs text-[var(--color-ink)] border border-[var(--color-border)]">
                  {selectedLog.oldData ? JSON.stringify(selectedLog.oldData, null, 2) : "null"}
                </pre>
              </div>

              <div>
                <span className="text-xs font-sans text-[var(--color-muted)] uppercase">New Data</span>
                <pre className="mt-1 max-h-48 overflow-auto rounded bg-[var(--color-bg)] p-3 text-xs text-[var(--color-ink)] border border-[var(--color-border)]">
                  {selectedLog.newData ? JSON.stringify(selectedLog.newData, null, 2) : "null"}
                </pre>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </PageContainer>
  );
}
