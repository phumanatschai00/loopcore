import React from "react";

export function LoopcoreLogo({
  size = "md",
  showTagline = false,
}: {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}) {
  const height = size === "sm" ? 24 : size === "lg" ? 40 : 32;
  const width = size === "sm" ? 124 : size === "lg" ? 206 : 165;

  return (
    <div className="inline-flex flex-col items-start select-none">
      <span className="sr-only">LOOPCORE</span>
      <svg
        width={width}
        height={height}
        viewBox="0 0 329 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <g transform="translate(-6, 0)">
          <path d="M 10 13 L 18.5 13 L 18.5 42.5 L 10 34 Z" fill="var(--text)" />
          <path
            d="M 10 37.2 L 15.3 42.5 L 20.3 42.5 L 28.8 51 L 17.5 51 L 10 43.5 Z"
            fill="var(--text)"
          />
          <path
            d="M 24.5 20.5 L 32 13 L 43.5 13 L 52 21.5 L 33 21.5 L 33 42.5 L 54 42.5 L 54 51 L 32 51 L 24.5 43.5 Z"
            fill="var(--text)"
          />
          <path d="M 46.5 13 L 54 13 L 54 20.5 Z" fill="var(--grade-a)" />
        </g>
        <rect x="64" y="8" width="1.5" height="48" fill="var(--grade-a)" />
        <g transform="translate(82, 17)">
          <path d="M 0.0 0 L 4.6 0 L 4.6 20.5 L 0.0 25.1 Z" fill="var(--text)" />
          <path
            d="M 0.0 28.1 L 2.7 25.4 L 21.0 25.4 L 21.0 30 L 0.0 30 Z"
            fill="var(--text)"
          />
          <path
            fillRule="evenodd"
            d="M 40.5 0.0 A 15.0 15.0 0 1 1 40.5 30.0 A 15.0 15.0 0 1 1 40.5 0.0 Z M 40.5 4.6 A 10.4 10.4 0 1 0 40.5 25.4 A 10.4 10.4 0 1 0 40.5 4.6 Z"
            fill="var(--text)"
          />
          <path
            fillRule="evenodd"
            d="M 75.0 0.0 A 15.0 15.0 0 1 1 75.0 30.0 A 15.0 15.0 0 1 1 75.0 0.0 Z M 75.0 4.6 A 10.4 10.4 0 1 0 75.0 25.4 A 10.4 10.4 0 1 0 75.0 4.6 Z"
            fill="var(--text)"
          />
          <path d="M 95.5 9.5 L 100.1 4.9 L 100.1 30 L 95.5 30 Z" fill="var(--text)" />
          <path
            fillRule="evenodd"
            d="M 95.5 6.1 L 101.6 0 L 109.75 0 A 9.75 9.75 0 1 1 109.75 19.5 L 100.1 19.5 L 100.1 14.9 L 109.75 14.9 A 5.15 5.15 0 1 0 109.75 4.6 L 97.0 4.6 Z"
            fill="var(--text)"
          />
          <path
            d="M 129.36 3.51 A 15.0 15.0 0 0 1 150.82 5.77 L 147.2 8.6 A 10.4 10.4 0 0 0 132.32 7.03 Z"
            fill="var(--text)"
          />
          <path
            d="M 150.82 24.23 A 15.0 15.0 0 1 1 127.18 5.77 L 130.8 8.6 A 10.4 10.4 0 1 0 147.2 21.4 Z"
            fill="var(--text)"
          />
          <path
            fillRule="evenodd"
            d="M 170.5 0.0 A 15.0 15.0 0 1 1 170.5 30.0 A 15.0 15.0 0 1 1 170.5 0.0 Z M 170.5 4.6 A 10.4 10.4 0 1 0 170.5 25.4 A 10.4 10.4 0 1 0 170.5 4.6 Z"
            fill="var(--text)"
          />
          <path d="M 191.0 9.5 L 195.6 4.9 L 195.6 30 L 191.0 30 Z" fill="var(--text)" />
          <path
            fillRule="evenodd"
            d="M 191.0 6.1 L 197.1 0 L 205.25 0 A 9.75 9.75 0 1 1 205.25 19.5 L 195.6 19.5 L 195.6 14.9 L 205.25 14.9 A 5.15 5.15 0 1 0 205.25 4.6 L 192.5 4.6 Z"
            fill="var(--text)"
          />
          <path
            d="M 203.2 19.2 L 208.6 19.2 L 216.5 30 L 210.8 30 Z"
            fill="var(--text)"
          />
          <path
            d="M 221.0 0 L 243.0 0 L 243.0 4.6 L 225.6 4.6 L 225.6 12.7 L 241.0 12.7 L 241.0 17.3 L 225.6 17.3 L 225.6 25.4 L 243.0 25.4 L 243.0 30 L 221.0 30 Z"
            fill="var(--text)"
          />
        </g>
      </svg>
      {showTagline && (
        <span className="text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase mt-1.5">
          UPGRADE THE LOOP
        </span>
      )}
    </div>
  );
}
