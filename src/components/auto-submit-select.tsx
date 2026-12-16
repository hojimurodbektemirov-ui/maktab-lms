"use client";
import type { ReactNode } from "react";

/** GET filtrlar uchun: tanlanganda formani avtomatik yuboradi. */
export function AutoSubmitSelect({ name, defaultValue, children, className = "input", label }: { name: string; defaultValue?: string; children: ReactNode; className?: string; label: string }) {
  return (
    <select
      name={name}
      aria-label={label}
      defaultValue={defaultValue}
      className={className}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    >
      {children}
    </select>
  );
}
