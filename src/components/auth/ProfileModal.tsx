"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/http/api-client";

export interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: {
    name: string;
    email: string;
    role: "user" | "superadmin";
    address?: string | null;
  } | null;
}

export function ProfileModal({ isOpen, onClose, user }: ProfileModalProps) {
  const router = useRouter();
  const [name, setName] = useState(user?.name || "");
  const [address, setAddress] = useState(user?.address || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [prevUser, setPrevUser] = useState(user);
  if (user !== prevUser) {
    setPrevUser(user);
    setName(user?.name || "");
    setAddress(user?.address || "");
    setPassword("");
    setConfirmPassword("");
    setError(null);
    setSuccess(null);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (password && password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    try {
      await apiClient("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          name,
          address: address || undefined,
          password: password || undefined,
          confirmPassword: confirmPassword || undefined,
        }),
      });

      setSuccess("Profile updated successfully.");
      setTimeout(() => {
        setPassword("");
        setConfirmPassword("");
        onClose();
        router.refresh();
      }, 1000);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to update profile.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Profile" maxWidth="md">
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

        <div>
          <Input
            label="Email Address"
            value={user?.email || ""}
            disabled
            className="bg-gray-100 cursor-not-allowed text-gray-500"
          />
          <p className="mt-1 text-[11px] text-[var(--color-muted)]">
            Email address cannot be changed.
          </p>
        </div>

        <div>
          <Input
            label="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your full name"
            required
          />
        </div>

        <div>
          <Input
            label="Default Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. Karawang, Jawa Barat"
          />
          <p className="mt-1 text-[11px] text-[var(--color-muted)]">
            Used as default fallback address for empty transaction records.
          </p>
        </div>

        <div>
          <PasswordInput
            label="New Password (Optional)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Leave blank to keep current password"
          />
          <p className="mt-1 text-[11px] text-[var(--color-muted)]">
            Must be at least 8 characters long.
          </p>
        </div>

        {password.length > 0 && (
          <div>
            <PasswordInput
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              required
            />
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" isLoading={isLoading}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
