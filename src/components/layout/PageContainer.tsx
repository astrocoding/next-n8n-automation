import React from "react";

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
}

export function PageContainer({ children, className = "" }: PageContainerProps) {
  return (
    <main className={`mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 md:py-8 ${className}`}>
      {children}
    </main>
  );
}
