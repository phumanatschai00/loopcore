"use client";

import React from "react";
import { MessageCircle } from "lucide-react";

export function FloatingLineChat() {
  return (
    <a
      href="https://line.me/R/ti/p/@loopcore"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="แชทกับทีมช่าง LOOPCORE ผ่าน LINE Official"
      className="no-print loop-press fixed bottom-20 lg:bottom-6 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--grade-a)] hover:-translate-y-0.5 text-xs font-semibold text-[var(--text)] shadow-lg"
    >
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--grade-a)] opacity-60" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--grade-a)]" />
      </span>
      <MessageCircle className="w-4 h-4 text-[#6EE7A2]" />
      <span>แชท LINE @loopcore</span>
    </a>
  );
}
