"use client";

import React from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";

export type AlertType = "success" | "confirm-delete" | "warning" | "info";

export interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: () => void;
  type?: AlertType;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
}

export function AlertModal({
  isOpen,
  onClose,
  onConfirm,
  type = "info",
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  isLoading = false,
}: AlertModalProps) {
  const getButtonVariant = () => {
    switch (type) {
      case "confirm-delete":
        return "danger";
      case "warning":
        return "primary";
      case "success":
        return "primary";
      default:
        return "secondary";
    }
  };

  const defaultConfirmLabel = () => {
    switch (type) {
      case "confirm-delete":
        return "Delete";
      case "warning":
        return "Proceed";
      case "success":
        return "OK";
      default:
        return "OK";
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="sm">
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-ink)] leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-3 pt-2">
          {type === "confirm-delete" || type === "warning" ? (
            <>
              <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
                {cancelLabel}
              </Button>
              <Button
                variant={getButtonVariant()}
                size="sm"
                onClick={onConfirm}
                isLoading={isLoading}
              >
                {confirmLabel || defaultConfirmLabel()}
              </Button>
            </>
          ) : (
            <Button
              variant={getButtonVariant()}
              size="sm"
              onClick={onConfirm || onClose}
              isLoading={isLoading}
            >
              {confirmLabel || defaultConfirmLabel()}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
