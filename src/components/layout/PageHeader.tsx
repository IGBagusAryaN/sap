import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description: string;
  badge?: string;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
}: PageHeaderProps) {
  return (
    <div
      data-gsap="enter"
      className="flex flex-col gap-3 border-b border-zinc-200 pb-5 dark:border-white/[0.06] sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {title}
          </h1>
          {badge && (
            <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
              {badge}
            </span>
          )}
        </div>
        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
          {description}
        </p>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
