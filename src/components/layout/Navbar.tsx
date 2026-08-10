"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { apiClient } from "@/lib/http/api-client";
import { ProfileModal } from "@/components/auth/ProfileModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { SettingsModal } from "@/components/settings/SettingsModal";

export interface NavbarProps {
  user?: {
    name: string;
    email: string;
    role: "user" | "superadmin";
    address?: string | null;
  } | null;
  onOpenProfile?: () => void;
}

export function Navbar({ user, onOpenProfile }: NavbarProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDropdownOpen(false);
        setIsMobileMenuOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await apiClient("/api/auth/signout", { method: "POST" });
    } catch {
      // Ignore
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const navLinks = !user
    ? []
    : user.role === "superadmin"
    ? [
        { href: "/admin/dashboard", label: "Dashboard" },
        { href: "/admin/users", label: "Users" },
        { href: "/admin/logs", label: "Logs" },
        { href: "/admin/sessions", label: "Sessions" },
      ]
    : [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/transactions", label: "Transactions" },
        { href: "/categories", label: "Categories" },
      ];

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleOpenProfileModal = () => {
    setIsDropdownOpen(false);
    setIsMobileMenuOpen(false);
    if (onOpenProfile) {
      onOpenProfile();
    } else {
      setIsProfileModalOpen(true);
    }
  };

  const handleOpenSettingsModal = () => {
    setIsDropdownOpen(false);
    setIsMobileMenuOpen(false);
    setIsSettingsModalOpen(true);
  };

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-[var(--color-border)] bg-white/95 backdrop-blur-md transition-all">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-8">
            <Link
              href={user ? (user.role === "superadmin" ? "/admin/dashboard" : "/dashboard") : "/"}
              className="flex items-center gap-1.5 text-xl font-extrabold tracking-tight text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)] rounded"
            >
              <Image
                src="/rekapsi.svg"
                alt="Rekapsi Logo"
                width={32}
                height={32}
                className="h-8 w-auto object-contain"
                priority
              />
              <span>Rekapsi</span>
            </Link>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex md:items-center md:gap-6">
              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`text-sm font-medium transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)] rounded px-2 py-1 ${
                      isActive
                        ? "text-[var(--color-primary)] border-b-2 border-[var(--color-primary)]"
                        : "text-[var(--color-ink)]"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* User / Auth Actions */}
          <div className="flex items-center gap-3">
            {user ? (
              <>
                {/* Real-time Notification Bell */}
                <NotificationBell />

                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    aria-expanded={isDropdownOpen}
                    aria-haspopup="true"
                    aria-label="User menu"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-secondary)] text-xs font-semibold text-white transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)] focus:ring-offset-2 cursor-pointer"
                  >
                    {getInitials(user.name)}
                  </button>

                  {/* Dropdown Menu - No Shadow */}
                  {isDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-md border border-[var(--color-border)] bg-white py-2 z-50">
                      <div className="border-b border-[var(--color-border)] px-4 py-2">
                        <p className="text-sm font-semibold text-[var(--color-ink)] truncate">
                          {user.name}
                        </p>
                        <p className="text-xs text-[var(--color-muted)] truncate">{user.email}</p>
                        <span className="mt-1 inline-block rounded bg-[var(--color-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-secondary)] uppercase">
                          {user.role}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleOpenProfileModal}
                        className="w-full text-left px-4 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-bg)] transition-colors cursor-pointer"
                      >
                        Profile
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenSettingsModal}
                        className="w-full text-left px-4 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-bg)] transition-colors cursor-pointer"
                      >
                        Settings
                      </button>

                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full text-left px-4 py-2 text-sm text-[var(--color-danger)] font-medium hover:bg-[var(--color-bg)] transition-colors cursor-pointer"
                      >
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-primary)] px-3 py-1.5 rounded transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="text-sm font-medium text-white bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] px-4 py-2 rounded-md transition-colors"
                >
                  Sign Up
                </Link>
              </div>
            )}

            {/* Mobile Menu Button */}
            {user && (
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="md:hidden rounded p-1 text-[var(--color-ink)] hover:bg-[var(--color-bg)]"
                aria-label="Toggle navigation"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isMobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        {isMobileMenuOpen && user && (
          <div className="md:hidden border-t border-[var(--color-border)] px-4 py-3 bg-[var(--color-bg)] space-y-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="block text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-primary)] py-1.5"
              >
                {link.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={handleOpenProfileModal}
              className="block w-full text-left text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-primary)] py-1.5"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={handleOpenSettingsModal}
              className="block w-full text-left text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-primary)] py-1.5"
            >
              User Settings
            </button>
          </div>
        )}
      </nav>
      {/* Layout Spacer to preserve document flow & prevent layout shift */}
      <div className="h-[61px] w-full shrink-0 pointer-events-none" aria-hidden="true" />

      {/* Integrated Profile Modal */}
      {user && (
        <ProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          user={user}
        />
      )}

      {/* Integrated Settings Modal */}
      {user && (
        <SettingsModal
          isOpen={isSettingsModalOpen}
          onClose={() => setIsSettingsModalOpen(false)}
        />
      )}
    </>
  );
}
