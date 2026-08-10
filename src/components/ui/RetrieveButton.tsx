"use client";

import React, { useState } from "react";
import { Button, ButtonVariant, ButtonSize } from "./Button";
import { RetrieveModal } from "./RetrieveModal";

export interface RetrieveButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  onSuccess?: () => void;
}

export function RetrieveButton({
  variant = "secondary",
  size = "md",
  className = "",
  onSuccess,
}: RetrieveButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={`flex items-center gap-1.5 ${className}`}
        onClick={() => setIsOpen(true)}
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
          />
        </svg>
        Retrieve
      </Button>

      <RetrieveModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSuccess={onSuccess}
      />
    </>
  );
}
