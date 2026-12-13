import React from "react";

export function LoopcoreLogo({
  size = "md",
  showTagline = false,
}: {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}) {
  const iconSize = size === "sm" ? 30 : size === "lg" ? 44 : 36;
  const textSize =
    size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="lcOrange" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--primary-hover)" />
            <stop offset="1" stopColor="var(--primary)" />
          </linearGradient>
          <linearGradient id="lcBlue" x1="48" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--grade-b-text)" />
            <stop offset="1" stopColor="var(--grade-b)" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="var(--bg)" stroke="rgba(255,255,255,0.12)" />
        {/* Infinity / Circular Tech Loop */}
        <path
          d="M15.5 16.5C11.36 16.5 8 19.86 8 24C8 28.14 11.36 31.5 15.5 31.5C20.2 31.5 23.2 26.8 25 24"
          stroke="url(#lcOrange)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M32.5 31.5C36.64 31.5 40 28.14 40 24C40 19.86 36.64 16.5 32.5 16.5C27.8 16.5 24.8 21.2 23 24"
          stroke="url(#lcBlue)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle cx="24" cy="24" r="3" fill="var(--grade-a)" />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`font-[family-name:var(--font-heading)] font-bold tracking-wider ${textSize}`}
        >
          <span className="text-[var(--text)]">LOOP</span>
          <span className="text-[var(--primary)]">CORE</span>
        </span>
        {showTagline && (
          <span className="text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase mt-1">
            UPGRADE THE LOOP
          </span>
        )}
      </div>
    </div>
  );
}
