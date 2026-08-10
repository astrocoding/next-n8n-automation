"use client";

import React from "react";
import { ALLOWED_PAGE_SIZES, PageSize } from "@/lib/http/pagination";
import { Select } from "./Select";
import { Button } from "./Button";

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  className?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  totalItems: number;
  currentPage: number;
  pageSize: PageSize;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSize) => void;
  sortColumn?: string;
  sortOrder?: "asc" | "desc";
  onSortChange?: (columnKey: string) => void;
  isLoading?: boolean;
  emptyMessage?: string;
}

export function DataTable<T extends { id: string | number }>({
  columns,
  data,
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortColumn,
  sortOrder = "desc",
  onSortChange,
  isLoading = false,
  emptyMessage = "No data found.",
}: DataTableProps<T>) {
  const totalPages = Math.ceil(totalItems / pageSize) || 1;

  const pageSizeOptions = ALLOWED_PAGE_SIZES.map((size) => ({
    value: String(size),
    label: `${size} per page`,
  }));

  return (
    <div className="w-full space-y-4">
      <div className="overflow-x-auto rounded-lg border border-[var(--color-border)] bg-white">
        <table className="w-full text-left text-sm text-[var(--color-ink)] border-collapse">
          <thead className="bg-[var(--color-bg)] text-xs font-semibold uppercase tracking-wider text-[var(--color-secondary)] border-b border-[var(--color-border)]">
            <tr>
              {columns.map((col) => {
                const isSorted = sortColumn === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`whitespace-nowrap px-4 py-3.5 ${
                      col.sortable ? "cursor-pointer select-none hover:bg-[var(--color-border)]/50" : ""
                    } ${col.className || ""}`}
                    onClick={() => col.sortable && onSortChange && onSortChange(col.key)}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{col.header}</span>
                      {col.sortable && (
                        <span className="text-xs text-[var(--color-muted)]">
                          {isSorted ? (sortOrder === "asc" ? "▲" : "▼") : "⇅"}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {isLoading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-[var(--color-muted)]">
                  <div className="flex items-center justify-center gap-2">
                    <svg className="h-5 w-5 animate-spin text-[var(--color-primary)]" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <span>Loading data...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-[var(--color-muted)]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--color-bg)]/50 transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className={`px-4 py-3 whitespace-nowrap text-sm ${col.className || ""}`}>
                      {col.render ? col.render(row) : (row as Record<string, unknown>)[col.key] as React.ReactNode}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:items-center sm:justify-between px-1">
        <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:items-center sm:text-left w-full sm:w-auto">
          <span className="text-xs text-[var(--color-muted)] text-center sm:text-left">
            Showing {totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, totalItems)} of {totalItems} entries
          </span>
          <div className="w-32">
            <Select
              options={pageSizeOptions}
              value={String(pageSize)}
              onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSize)}
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage <= 1 || isLoading}
            onClick={() => onPageChange(currentPage - 1)}
          >
            Previous
          </Button>
          <span className="text-xs text-[var(--color-ink)] font-medium px-2">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages || isLoading}
            onClick={() => onPageChange(currentPage + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
