"use client";

import React from "react";

interface FieldHintProps {
  children: React.ReactNode;
  hint: string;
  position?: "top" | "bottom";
  className?: string;
}

/**
 * Subtle hover/focus tooltip attached directly to a field title (no extra icon).
 */
export function FieldHint({
  children,
  hint,
  position = "top",
  className = "",
}: FieldHintProps) {
  const posClasses =
    position === "bottom"
      ? "top-full mt-1.5"
      : "bottom-full mb-1.5";

  return (
    <span
      tabIndex={0}
      className={`group relative inline-flex items-center border-b border-dotted border-zinc-400/70 cursor-help focus:outline-none ${className}`}
    >
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-0 ${posClasses} z-50 w-64 sm:w-72 rounded-xl bg-zinc-900 px-3 py-2 text-[11px] font-normal normal-case tracking-normal leading-snug text-zinc-100 shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus:opacity-100`}
      >
        {hint}
      </span>
    </span>
  );
}
