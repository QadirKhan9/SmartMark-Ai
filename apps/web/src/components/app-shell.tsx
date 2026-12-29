"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArchiveRestore,
  Bookmark,
  Chrome,
  FolderTree,
  HardDrive,
  Home,
  Layers,
  LayoutDashboard,
  Menu,
  PanelLeft,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LiveBookmarkSync } from "@/components/live-bookmark-sync";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/home", label: "Overview", icon: Home },
  { href: "/bookmarks", label: "All Bookmarks", icon: Bookmark },
  { href: "/profiles", label: "Chrome Profiles", icon: Chrome },
  { href: "/folders", label: "Folders", icon: FolderTree },
  { href: "/collections", label: "Collections", icon: Layers },
  { href: "/ai-search", label: "AI Search", icon: Sparkles },
  { href: "/backup", label: "Backup & Restore", icon: ArchiveRestore },
  { href: "/settings", label: "Settings", icon: Settings },
];

function BrandMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-[var(--foreground)]"
    >
      <path
        d="M5 3.5C5 2.94772 5.44772 2.5 6 2.5H14C14.5523 2.5 15 2.94772 15 3.5V17.25L10 13.75L5 17.25V3.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="7.5" r="1.5" fill="var(--accent-brand)" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-[var(--border)] bg-[var(--card)] transition-[width] duration-200 md:flex",
          sidebarCollapsed ? "w-16" : "w-60"
        )}
      >
        <div className="flex h-14 items-center border-b border-[var(--border)] px-4">
          <Link
            href="/"
            className={cn(
              "flex items-center gap-2.5 overflow-hidden text-[15px] font-medium tracking-tight",
              sidebarCollapsed && "mx-auto"
            )}
          >
            <BrandMark />
            {!sidebarCollapsed && <span className="truncate">SmartMark AI</span>}
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  "relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-normal transition-colors duration-150",
                  sidebarCollapsed && "justify-center px-0",
                  active
                    ? "font-medium text-[var(--foreground)]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--accent)]/60 hover:text-[var(--foreground)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="active-nav-pill"
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 rounded-lg bg-[var(--secondary)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  />
                )}
                <Icon
                  className={cn(
                    "relative z-10 h-4 w-4 shrink-0",
                    active
                      ? "text-[var(--foreground)]"
                      : "text-[var(--muted-foreground)]"
                  )}
                  strokeWidth={1.5}
                />
                {!sidebarCollapsed && (
                  <span className="relative z-10 truncate">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-4">
          <div
            className={cn(
              "flex items-center gap-2 text-xs text-[var(--muted-foreground)]",
              sidebarCollapsed && "justify-center"
            )}
            title="Local-only IndexedDB storage"
          >
            <HardDrive className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            {!sidebarCollapsed && (
              <span className="truncate">Local IndexedDB</span>
            )}
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--background)]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--background)]/95 px-6 backdrop-blur-xs">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex"
              aria-label="Toggle sidebar"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
            >
              <PanelLeft className="h-4 w-4" strokeWidth={1.5} />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Menu className="h-4 w-4" strokeWidth={1.5} />
              )}
            </Button>

            <div
              className="mx-1 h-4 w-px bg-[var(--border)]"
              aria-hidden="true"
            />
            <span className="text-sm font-medium">{currentNav.label}</span>
          </div>

          <div className="flex items-center gap-2">
            <LiveBookmarkSync />
            <ThemeToggle />
          </div>
        </header>

        <AnimatePresence initial={false}>
          {mobileMenuOpen && (
            <motion.nav
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-b border-[var(--border)] bg-[var(--card)] md:hidden"
              aria-label="Mobile navigation"
            >
              <div className="space-y-1 p-3">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150",
                        active
                          ? "bg-[var(--secondary)] font-medium text-[var(--foreground)]"
                          : "text-[var(--muted-foreground)] hover:bg-[var(--accent)] hover:text-[var(--foreground)]"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>

        <main className="flex-1 p-6 lg:p-8">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
