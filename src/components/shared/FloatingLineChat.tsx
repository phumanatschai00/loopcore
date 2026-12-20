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
      className="no-print loop-press fixed bottom-[calc(1rem+var(--sticky-cta-offset,0px)+var(--compare-bar-offset,0px))] right-4 lg:bottom-[calc(1.5rem+var(--sticky-cta-offset,0px)+var(--compare-bar-offset,0px))] lg:right-6 z-30 inline-flex items-center justify-center gap-2 h-11 w-11 sm:w-auto sm:px-4 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--grade-a)] hover:-translate-y-0.5 text-xs font-semibold text-[var(--text)] shadow-lg"
    >
      <span className="hidden sm:flex relative h-2 w-2">
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--grade-a)]" />
      </span>
      <MessageCircle className="w-4 h-4 text-[var(--grade-a-text)]" />
      <span className="hidden sm:inline">แชท LINE @loopcore</span>
    </a>
  );
}
