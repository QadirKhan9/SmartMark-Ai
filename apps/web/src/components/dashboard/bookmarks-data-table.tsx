"use client";

import * as React from "react";
import type { Bookmark } from "@smartmark/shared";
import { ExternalLink, Globe, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { isSafeHttpUrl } from "@/lib/url";

interface BookmarksDataTableProps {
  bookmarks: Bookmark[];
  profileNames?: Record<string, string>;
  onAdd: () => void;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
}

export function BookmarksDataTable({
  bookmarks,
  profileNames = {},
  onAdd,
  onEdit,
  onDelete,
}: BookmarksDataTableProps) {
  const [tab, setTab] = React.useState<"all" | "manual" | "chrome" | "tagged">("all");
  const [query, setQuery] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookmarks.filter((b) => {
      if (tab === "manual" && b.source !== "manual") return false;
      if (tab === "chrome" && b.source !== "chrome") return false;
      if (tab === "tagged" && b.tags.length === 0) return false;

      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.domain.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [bookmarks, tab, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) =>
            setTab(v as "all" | "manual" | "chrome" | "tagged")
          }
          className="space-y-0"
        >
          <TabsList>
            <TabsTrigger value="all">
              All <span className="ml-1.5 font-mono tabular-nums opacity-70">{bookmarks.length}</span>
            </TabsTrigger>
            <TabsTrigger value="manual">Manual</TabsTrigger>
            <TabsTrigger value="chrome">Chrome</TabsTrigger>
            <TabsTrigger value="tagged">Tagged</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]"
              strokeWidth={1.5}
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="h-8 rounded-lg pl-8 text-xs"
              aria-label="Search bookmarks"
            />
          </div>
          <Button type="button" size="sm" onClick={onAdd}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Add Bookmark
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-[var(--muted)]/40 hover:bg-[var(--muted)]/40">
              <TableHead className="font-medium">Bookmark</TableHead>
              <TableHead className="hidden font-medium md:table-cell">Profile</TableHead>
              <TableHead className="hidden font-medium sm:table-cell">Tags</TableHead>
              <TableHead className="hidden font-medium lg:table-cell">Source</TableHead>
              <TableHead className="hidden font-medium lg:table-cell">Updated</TableHead>
              <TableHead className="w-[112px] text-right font-medium">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length > 0 ? (
              filtered.map((bookmark) => {
                const safeUrl = isSafeHttpUrl(bookmark.url);
                const profileLabel =
                  profileNames[bookmark.profileId] ?? "Local Library";
                const updatedLabel = new Date(
                  bookmark.updatedAt
                ).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });

                return (
                  <TableRow key={bookmark.id}>
                    <TableCell className="max-w-[300px]">
                      <div className="flex items-center gap-3">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--muted)]">
                          <Globe
                            className="h-4 w-4 text-[var(--muted-foreground)]"
                            strokeWidth={1.5}
                          />
                        </div>
                        <div className="min-w-0">
                          {safeUrl ? (
                            <a
                              href={bookmark.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block truncate text-sm font-medium hover:underline"
                            >
                              {bookmark.title}
                            </a>
                          ) : (
                            <span className="block truncate text-sm font-medium text-[var(--destructive)]">
                              {bookmark.title}
                            </span>
                          )}
                          <span className="block truncate font-mono text-xs text-[var(--muted-foreground)]">
                            {bookmark.domain}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="hidden text-xs text-[var(--muted-foreground)] md:table-cell">
                      {profileLabel}
                    </TableCell>

                    <TableCell className="hidden sm:table-cell">
                      {bookmark.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {bookmark.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="secondary">
                              {tag}
                            </Badge>
                          ))}
                          {bookmark.tags.length > 3 && (
                            <span className="px-1 font-mono text-xs text-[var(--muted-foreground)] tabular-nums">
                              +{bookmark.tags.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--muted-foreground)]">
                          —
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="hidden lg:table-cell">
                      <span className="font-mono text-xs capitalize text-[var(--muted-foreground)]">
                        {bookmark.source}
                      </span>
                    </TableCell>

                    <TableCell className="hidden font-mono text-xs text-[var(--muted-foreground)] tabular-nums lg:table-cell">
                      {updatedLabel}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {safeUrl && (
                          <a
                            href={bookmark.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${bookmark.title}`}
                            title="Open in new tab"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted-foreground)] transition-colors duration-150 hover:bg-[var(--accent)] hover:text-[var(--foreground)]"
                          >
                            <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
                          </a>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${bookmark.title}`}
                          onClick={() => onEdit(bookmark)}
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.5} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="hover:text-[var(--destructive)]"
                          aria-label={`Remove ${bookmark.title}`}
                          onClick={() => onDelete(bookmark)}
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-sm text-[var(--muted-foreground)]"
                >
                  {bookmarks.length === 0
                    ? "No bookmarks saved yet"
                    : "No bookmarks match the current filter"}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
