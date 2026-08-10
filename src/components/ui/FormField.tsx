import React from "react";

export interface FormFieldProps {
  children: React.ReactNode;
  className?: string;
}

export function FormField({ children, className = "" }: FormFieldProps) {
  return <div className={`space-y-1.5 ${className}`}>{children}</div>;
}
