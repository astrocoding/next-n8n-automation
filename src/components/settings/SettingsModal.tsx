"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { UserSettings } from "@/features/settings/types";
import { apiClient } from "@/lib/http/api-client";

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TIMEZONE_OPTIONS = [
  { value: "Asia/Jakarta", label: "Asia/Jakarta (WIB GMT+7)" },
  { value: "Asia/Makassar", label: "Asia/Makassar (WITA GMT+8)" },
  { value: "Asia/Jayapura", label: "Asia/Jayapura (WIT GMT+9)" },
  { value: "UTC", label: "UTC (GMT+0)" },
  { value: "America/New_York", label: "America/New_York (EST)" },
  { value: "Europe/London", label: "Europe/London (GMT)" },
];

const PERIOD_OPTIONS = [
  { value: "daily", label: "Daily (Harian)" },
  { value: "weekly", label: "Weekly (Mingguan)" },
  { value: "monthly", label: "Monthly (Bulanan)" },
  { value: "annually", label: "Annually (Tahunan)" },
];

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [autoRetrieve, setAutoRetrieve] = useState(true);
  const [period, setPeriod] = useState<UserSettings["period"]>("daily");
  const [timezone, setTimezone] = useState("Asia/Jakarta");
  const [notification, setNotification] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let ignore = false;
    async function loadSettings() {
      setIsLoading(true);
      setError(null);
      setSuccess(null);
      try {
        const res = await apiClient<UserSettings>("/api/settings");
        if (!ignore && res.data) {
          setAutoRetrieve(res.data.autoRetrieve);
          setPeriod(res.data.period);
          setTimezone(res.data.timezone || "Asia/Jakarta");
          setNotification(res.data.notification);
        }
      } catch (err: unknown) {
        if (!ignore && err instanceof Error) {
          setError(err.message);
        }
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    loadSettings();
    return () => {
      ignore = true;
    };
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSaving(true);

    try {
      await apiClient<UserSettings>("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          autoRetrieve,
          period,
          timezone,
          notification,
        }),
      });

      setSuccess("Settings updated successfully.");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to update settings.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="User Preferences & System Settings" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-xs font-medium text-red-800 border border-red-200">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-md bg-emerald-50 p-3 text-xs font-medium text-emerald-800 border border-emerald-200">
            {success}
          </div>
        )}

        {isLoading ? (
          <div className="py-8 text-center text-xs text-[var(--color-muted)]">
            Loading user settings...
          </div>
        ) : (
          <>
            {/* Auto Retrieve Setting */}
            <div className="flex items-center justify-between p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]">
              <div>
                <label className="text-xs font-semibold text-[var(--color-ink)] block">
                  Auto Retrieve Email Automation
                </label>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Automatically trigger N8N email retrieval automation workflow.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoRetrieve}
                onChange={(e) => setAutoRetrieve(e.target.checked)}
                className="h-5 w-5 rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-focus)] cursor-pointer"
              />
            </div>

            {/* Notification Subscription Setting */}
            <div className="flex items-center justify-between p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]">
              <div>
                <label className="text-xs font-semibold text-[var(--color-ink)] block">
                  Real-time Notifications & WebSockets
                </label>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Subscribe to live SSE/WebSocket events & hardware OS desktop banners.
                </p>
              </div>
              <input
                type="checkbox"
                checked={notification}
                onChange={(e) => setNotification(e.target.checked)}
                className="h-5 w-5 rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-focus)] cursor-pointer"
              />
            </div>

            {/* Period Dropdown */}
            <Select
              label="Retrieve Period Schedule"
              options={PERIOD_OPTIONS}
              value={period}
              onChange={(e) => setPeriod(e.target.value as UserSettings["period"])}
            />

            {/* Timezone Dropdown */}
            <Select
              label="System Timezone"
              options={TIMEZONE_OPTIONS}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            />

            <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
              <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={isSaving}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={isSaving}>
                Save Settings
              </Button>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
