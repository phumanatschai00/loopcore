import React from "react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  title: string;
  description?: string;
  eyebrow?: React.ReactNode;
  action?: React.ReactNode;
  as?: "h1" | "h2";
  titleClassName?: string;
  className?: string;
}

export function SectionHeader({
  title,
  description,
  eyebrow,
  action,
  as = "h2",
  titleClassName,
  className,
}: SectionHeaderProps) {
  const Tag = as;

  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div>
        {eyebrow ? <div className="mb-1.5">{eyebrow}</div> : null}
        <Tag className={cn("type-h1 text-[var(--text)]", titleClassName)}>{title}</Tag>
        {description ? (
          <p className="text-sm text-[var(--text-muted)] mt-1">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
