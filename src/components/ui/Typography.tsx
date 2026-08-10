import React from "react";

interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  children: React.ReactNode;
  className?: string;
}

export function H1({ children, className = "", ...props }: HeadingProps) {
  return (
    <h1
      className={`text-3xl font-bold tracking-tight text-[var(--color-ink)] md:text-4xl ${className}`}
      {...props}
    >
      {children}
    </h1>
  );
}

export function H2({ children, className = "", ...props }: HeadingProps) {
  return (
    <h2
      className={`text-2xl font-semibold tracking-tight text-[var(--color-ink)] md:text-3xl ${className}`}
      {...props}
    >
      {children}
    </h2>
  );
}

export function H3({ children, className = "", ...props }: HeadingProps) {
  return (
    <h3
      className={`text-xl font-semibold text-[var(--color-ink)] md:text-2xl ${className}`}
      {...props}
    >
      {children}
    </h3>
  );
}

export function H4({ children, className = "", ...props }: HeadingProps) {
  return (
    <h4
      className={`text-lg font-medium text-[var(--color-ink)] md:text-xl ${className}`}
      {...props}
    >
      {children}
    </h4>
  );
}

export function H5({ children, className = "", ...props }: HeadingProps) {
  return (
    <h5
      className={`text-base font-medium text-[var(--color-ink)] ${className}`}
      {...props}
    >
      {children}
    </h5>
  );
}

export function H6({ children, className = "", ...props }: HeadingProps) {
  return (
    <h6
      className={`text-sm font-medium text-[var(--color-ink)] ${className}`}
      {...props}
    >
      {children}
    </h6>
  );
}

interface ParagraphProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
  className?: string;
}

export function P({ children, className = "", ...props }: ParagraphProps) {
  return (
    <p
      className={`text-base leading-relaxed text-[var(--color-ink)] ${className}`}
      {...props}
    >
      {children}
    </p>
  );
}
