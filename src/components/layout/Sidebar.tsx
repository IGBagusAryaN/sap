"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Code2,
  GitBranch,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface NavItem {
  href: string;
  label: string;
  shortDesc: string;
  shortcut: string;
  icon: typeof GitBranch;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/overview",
    label: "Ringkasan Sistem",
    shortDesc: "Profil & Master Data SAP",
    shortcut: "1",
    icon: LayoutDashboard,
  },
  {
    href: "/tracer",
    label: "Lacak Dokumen",
    shortDesc: "Alur PR ke Invoice",
    shortcut: "2",
    icon: GitBranch,
  },
  {
    href: "/flows",
    label: "Alur Bisnis SAP",
    shortDesc: "Flowchart & Skema Modul",
    shortcut: "3",
    icon: Workflow,
  },
  {
    href: "/rules",
    label: "Aturan Sistem",
    shortDesc: "SP, View & FMS",
    shortcut: "4",
    icon: Code2,
  }
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Navigasi Utama"
      className={cn(
        "flex h-screen shrink-0 flex-col border-r border-zinc-200 bg-zinc-50/80 transition-[width] duration-200 ease-out dark:border-white/[0.06] dark:bg-[#0A0A0A]",
        collapsed ? "w-[60px]" : "w-[244px]"
      )}
    >
      {/* Header Brand */}
      <div className="flex h-12 items-center justify-between border-b border-zinc-200 px-3 dark:border-white/[0.06]">
        <Link
          href="/tracer"
          className={cn(
            "flex items-center gap-2.5 overflow-hidden rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400",
            collapsed && "w-full justify-center"
          )}
        >
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-zinc-900 text-[11px] font-bold tracking-tight text-white dark:bg-zinc-100 dark:text-zinc-950">
            S
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
                SAP Add-on
              </div>
            </div>
          )}
        </Link>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Ciutkan sidebar (Ctrl+B)"
            aria-label="Ciutkan sidebar"
            className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Tombol perluas saat sidebar diciutkan */}
      {collapsed && (
        <div className="flex justify-center border-b border-zinc-200 py-2 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Perluas sidebar (Ctrl+B)"
            aria-label="Perluas sidebar"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
          >
            <PanelLeftOpen className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Navigasi */}
      <nav className="flex-1 space-y-0.5 p-2">
        {!collapsed && (
          <div className="px-2.5 pb-1.5 pt-2 text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Menu
          </div>
        )}

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              title={
                collapsed
                  ? `${item.label} (Alt+${item.shortcut})`
                  : item.shortDesc
              }
              className={cn(
                "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400",
                collapsed && "justify-center px-0",
                isActive
                  ? "bg-zinc-200/75 font-medium text-zinc-950 dark:bg-white/[0.07] dark:text-zinc-50"
                  : "text-zinc-600 hover:bg-zinc-200/45 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-colors",
                  isActive
                    ? "text-zinc-950 dark:text-zinc-100"
                    : "text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-300"
                )}
              />
              {!collapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="truncate leading-tight">{item.label}</div>
                    <div className="truncate text-[11px] font-normal text-zinc-400 dark:text-zinc-500">
                      {item.shortDesc}
                    </div>
                  </div>
                  <span className="hidden font-mono text-[10px] text-zinc-400 group-hover:inline dark:text-zinc-500">
                    ⌥{item.shortcut}
                  </span>
                </>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Info Footer Minimalis */}
      <div className="border-t border-zinc-200 px-3.5 py-3 dark:border-white/[0.06]">
        {!collapsed ? (
          <div className="flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
            <span>Read-Only SAP B1</span>
            <span className="font-mono text-[10px]">Ctrl+B</span>
          </div>
        ) : (
          <div
            title="Mode Read-Only SAP B1 aktif"
            className="text-center font-mono text-[10px] text-zinc-400 dark:text-zinc-500"
          >
            RO
          </div>
        )}
      </div>
    </aside>
  );
}
