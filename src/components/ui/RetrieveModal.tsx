"use client";

import React, { useState } from "react";
import { Modal } from "./Modal";
import { Input } from "./Input";
import { Button } from "./Button";
import { apiClient } from "@/lib/http/api-client";

export interface RetrieveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

function formatDateYYYYMMDD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

function formatDateDDMMYYYY(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${day}/${m}/${y}`;
}

export function RetrieveModal({ isOpen, onClose, onSuccess }: RetrieveModalProps) {
  // Default values matching app.py: start = 1st of month, end = today
  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  const formatInputDate = (d: Date) => d.toISOString().split("T")[0]!;

  const [startDateStr, setStartDateStr] = useState(formatInputDate(firstOfMonth));
  const [endDateStr, setEndDateStr] = useState(formatInputDate(today));

  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Compute calculated dates matching app.py
  const startDate = new Date(startDateStr);
  const endDate = new Date(endDateStr);

  const afterDateObj = new Date(startDate);
  afterDateObj.setDate(afterDateObj.getDate() - 1);

  const beforeDateObj = new Date(endDate);
  beforeDateObj.setDate(beforeDateObj.getDate() + 1);

  const gmailAfterDate = formatDateYYYYMMDD(afterDateObj);
  const gmailBeforeDate = formatDateYYYYMMDD(beforeDateObj);
  const filterDisplay = `${formatDateDDMMYYYY(startDate)} sampai ${formatDateDDMMYYYY(endDate)}`;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const res = await apiClient<{ requestId: string }>("/api/webhooks/retrieve", {
        method: "POST",
        body: JSON.stringify({
          start_date: startDateStr,
          end_date: endDateStr,
          gmail_after_date: gmailAfterDate,
          gmail_before_date: gmailBeforeDate,
          filter_display: filterDisplay,
        }),
      });

      setSuccessMessage(res.message || "Request sent successfully to N8N webhook (Status 200 OK).");
      if (onSuccess) onSuccess();
    } catch (err: unknown) {
      const errorObj = err as { message?: string };
      setErrorMessage(errorObj.message || "Failed to trigger N8N webhook request.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setSuccessMessage(null);
        setErrorMessage(null);
        onClose();
      }}
      title="Retrieve N8N Webhook Automation"
      maxWidth="md"
    >
      <form onSubmit={handleSend} className="space-y-4">
        {successMessage && (
          <div className="rounded-md border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 p-3 text-xs font-medium text-[var(--color-success)]">
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-md border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 p-3 text-xs font-medium text-[var(--color-danger)]">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Tanggal Mulai (Start Date)"
            type="date"
            value={startDateStr}
            onChange={(e) => setStartDateStr(e.target.value)}
            required
          />
          <Input
            label="Tanggal Akhir (End Date)"
            type="date"
            value={endDateStr}
            onChange={(e) => setEndDateStr(e.target.value)}
            required
          />
        </div>

        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-3 space-y-1.5 text-xs">
          <p className="text-[var(--color-secondary)] font-semibold uppercase">Computed Parameters</p>
          <div className="grid grid-cols-2 gap-2 text-[var(--color-ink)]">
            <p><strong>gmail_after_date:</strong> {gmailAfterDate}</p>
            <p><strong>gmail_before_date:</strong> {gmailBeforeDate}</p>
          </div>
          <p className="text-[var(--color-ink)]"><strong>filter_display:</strong> {filterDisplay}</p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSuccessMessage(null);
              setErrorMessage(null);
              onClose();
            }}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
            Send Request to N8N
          </Button>
        </div>
      </form>
    </Modal>
  );
}
