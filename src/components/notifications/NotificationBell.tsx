"use client";

import React, { useState, useEffect, useRef } from "react";
import { AppNotification } from "@/features/notifications/types";
import { apiClient } from "@/lib/http/api-client";

export function NotificationBell() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [hasOSPermission, setHasOSPermission] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ignore = false;

    async function initData() {
      if (typeof window !== "undefined" && "Notification" in window) {
        setHasOSPermission(Notification.permission === "granted");
      }
      try {
        const res = await apiClient<{ items: AppNotification[]; unreadCount: number }>("/api/notifications");
        if (!ignore) {
          setNotifications(res.data?.items || []);
          setUnreadCount(res.data?.unreadCount || 0);
        }
      } catch {
        // Ignore network errors
      }
    }

    initData();

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      ignore = true;
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource("/api/notifications/stream");

      eventSource.addEventListener("notification", (e: MessageEvent) => {
        try {
          const newNotif: AppNotification = JSON.parse(e.data);
          setNotifications((prev) => [newNotif, ...prev.slice(0, 19)]);
          setUnreadCount((prev) => prev + 1);

          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            new Notification(newNotif.title, {
              body: newNotif.message,
              tag: newNotif.id,
            });
          }
        } catch {
          // Ignore parsing error
        }
      });
    } catch {
      // EventSource failed
    }

    return () => {
      if (eventSource) eventSource.close();
    };
  }, []);

  const requestOSPermission = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission();
      setHasOSPermission(perm === "granted");
      if (perm === "granted") {
        new Notification("Desktop Notifications Enabled", {
          body: "You will now receive real-time bulk transaction and email automation updates.",
        });
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient("/api/notifications", { method: "PUT" });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore
    }
  };

  const handleMarkSingleRead = async (id: string) => {
    try {
      await apiClient("/api/notifications", {
        method: "PUT",
        body: JSON.stringify({ id }),
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        aria-expanded={isOpen}
        className="relative rounded-full p-2 text-[var(--color-ink)] hover:bg-[var(--color-bg)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)] transition-colors cursor-pointer"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-danger)] text-[9px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg border border-[var(--color-border)] bg-white shadow-lg z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3 bg-[var(--color-bg)]">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink)]">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[var(--color-primary)] px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-[var(--color-primary)] hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>

          {!hasOSPermission && (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs flex items-center justify-between gap-2">
              <span className="text-amber-800 text-[11px]">
                Enable OS Desktop notifications for real-time hardware banners.
              </span>
              <button
                type="button"
                onClick={requestOSPermission}
                className="shrink-0 font-bold text-amber-900 underline text-[11px] cursor-pointer"
              >
                Enable
              </button>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--color-border)]">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[var(--color-muted)]">
                No notifications yet.
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => !notif.isRead && handleMarkSingleRead(notif.id)}
                  className={`p-3 text-xs transition-colors cursor-pointer ${
                    !notif.isRead ? "bg-blue-50/50 hover:bg-blue-50" : "hover:bg-[var(--color-bg)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[var(--color-ink)]">{notif.title}</span>
                    <span className="text-[10px] text-[var(--color-muted)] shrink-0">
                      {new Date(notif.createdAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--color-muted)] line-clamp-2">
                    {notif.message}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="inline-block rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--color-secondary)] uppercase">
                      {notif.type}
                    </span>
                    {!notif.isRead && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] inline-block" />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
