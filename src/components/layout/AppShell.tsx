"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { NAV_ITEMS, Sidebar } from "./Sidebar";
import { SapConnectionProvider } from "./SapConnectionProvider";
import { SapHealthBadge } from "./SapHealthBadge";
import { useTheme } from "./ThemeProvider";

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();

  const toggleCollapse = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggleCollapse();
        return;
      }

      if (event.altKey && !isInput) {
        const match = NAV_ITEMS.find((item) => item.shortcut === event.key);
        if (match) {
          event.preventDefault();
          router.push(match.href);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router, toggleCollapse]);

  const currentNav =
    NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? NAV_ITEMS[0];

  const isLockedScrollPage =
    pathname === "/rules" || pathname.startsWith("/rules/");

  return (
    <SapConnectionProvider>
      <div className="flex h-screen w-full overflow-hidden bg-[#FAFAFA] text-zinc-950 dark:bg-[#0A0A0A] dark:text-zinc-100">
        <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapse} />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top Bar Minimalis Solid (Tanpa Blur untuk Scroll Ringan) */}
          <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-200 bg-[#FAFAFA] px-6 dark:border-white/[0.06] dark:bg-[#0A0A0A]">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-zinc-400 dark:text-zinc-500">
                SAP Admin Companion
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">/</span>
              <span className="font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
                {currentNav.label}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <SapHealthBadge />

              <button
                type="button"
                onClick={toggleTheme}
                title={`Ganti ke mode ${theme === "dark" ? "terang" : "gelap"}`}
                aria-label={`Ganti ke mode ${theme === "dark" ? "terang" : "gelap"}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 text-zinc-500 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:border-white/[0.14] dark:hover:bg-white/[0.05] dark:hover:text-zinc-100"
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </header>

          {/* Area Kerja Utama */}
          <main
            className={
              isLockedScrollPage
                ? "flex min-h-0 flex-1 flex-col overflow-hidden"
                : "min-h-0 flex-1 overflow-y-auto px-6 py-6 md:px-8"
            }
          >
            {children}
          </main>
        </div>
      </div>
    </SapConnectionProvider>
  );
}
