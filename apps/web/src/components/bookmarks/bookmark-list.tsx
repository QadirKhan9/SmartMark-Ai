"use client";

import * as React from "react";
import type { Bookmark } from "@smartmark/shared";
import { AnimatePresence, motion } from "motion/react";
import { Copy, ExternalLink, Globe, Pencil, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isSafeHttpUrl } from "@/lib/url";

interface BookmarkListProps {
  bookmarks: Bookmark[];
  profileNames?: Record<string, string>;
  duplicateUrls?: Set<string>;
  view?: "list" | "grid";
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
}

export function BookmarkList({
  bookmarks,
  profileNames = {},
  duplicateUrls,
  view = "list",
  onEdit,
  onDelete,
}: BookmarkListProps) {
  return (
    <div
      className={
        view === "grid"
          ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          : "space-y-3"
      }
    >
      <AnimatePresence initial={false}>
        {bookmarks.map((bookmark) => {
          const safeUrl = isSafeHttpUrl(bookmark.url);
          const profileLabel =
            profileNames[bookmark.profileId] ?? "Local Library";
          const isDuplicate = duplicateUrls?.has(bookmark.normalizedUrl) ?? false;

          return (
            <motion.div
              key={bookmark.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="h-full"
            >
              <Card
                className={
                  view === "grid"
                    ? "flex h-full flex-col justify-between gap-4 p-4 transition-shadow hover:shadow-sm"
                    : "flex flex-col justify-between gap-4 p-4 transition-shadow hover:shadow-sm sm:flex-row sm:items-start"
                }
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--border)] bg-[var(--muted)]">
                      <Globe className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {safeUrl ? (
                        <a
                          href={bookmark.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 font-medium hover:underline"
                        >
                          <span className="truncate">{bookmark.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                        </a>
                      ) : (
                        <span className="font-medium text-[var(--destructive)]">
                          {bookmark.title} (unsafe URL)
                        </span>
                      )}

                      <p className="truncate text-xs text-[var(--muted-foreground)]">
                        {bookmark.domain} · {profileLabel}
                      </p>
                    </div>
                  </div>

                  {bookmark.description && (
                    <p className="line-clamp-2 pl-8 text-sm text-[var(--muted-foreground)]">
                      {bookmark.description}
                    </p>
                  )}

                  {(bookmark.tags.length > 0 || isDuplicate) && (
                    <div className="flex flex-wrap gap-1.5 pl-8 pt-1">
                      {isDuplicate && (
                        <Badge
                          variant="outline"
                          className="gap-1 border-amber-500/40 text-amber-600 dark:text-amber-400"
                        >
                          <Copy className="h-2.5 w-2.5" />
                          Duplicate URL
                        </Badge>
                      )}
                      {bookmark.tags.map((tag) => (
                        <Badge key={tag} variant="secondary">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div
                  className={
                    view === "grid"
                      ? "flex items-center justify-end gap-1 border-t border-[var(--border)] pt-2"
                      : "flex shrink-0 items-center gap-1 self-end sm:self-start"
                  }
                >
                  {safeUrl && (
                    <a
                      href={bookmark.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${bookmark.title}`}
                      title="Open in new tab"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--muted-foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--foreground)]"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${bookmark.title}`}
                    title="Edit bookmark"
                    onClick={() => onEdit(bookmark)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${bookmark.title}`}
                    title="Remove from SmartMark"
                    onClick={() => onDelete(bookmark)}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--destructive)]" />
                  </Button>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
