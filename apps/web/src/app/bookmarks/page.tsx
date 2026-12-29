"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, LayoutGrid, List, Plus, Search } from "lucide-react";
import type { Bookmark } from "@smartmark/shared";
import { db, ensureDefaultProfile } from "@/database/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BookmarkFormDialog } from "@/components/bookmarks/bookmark-form-dialog";
import { DeleteBookmarkDialog } from "@/components/bookmarks/delete-bookmark-dialog";
import { BookmarkList } from "@/components/bookmarks/bookmark-list";

const PAGE_SIZE = 24;

type SortField = "updatedAt" | "title" | "domain" | "dateAdded" | "profile";

export default function BookmarksPage() {
  const [query, setQuery] = React.useState("");
  const [profileFilter, setProfileFilter] = React.useState<string>("all");
  const [duplicatesOnly, setDuplicatesOnly] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<SortField>("updatedAt");
  const [view, setView] = React.useState<"list" | "grid">("list");
  const [page, setPage] = React.useState(1);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingBookmark, setEditingBookmark] = React.useState<Bookmark | null>(null);
  const [deletingBookmark, setDeletingBookmark] = React.useState<Bookmark | null>(null);

  React.useEffect(() => {
    void ensureDefaultProfile();
  }, []);

  const bookmarks = useLiveQuery(
    () => db.bookmarks.orderBy("updatedAt").reverse().toArray(),
    []
  );
  const profiles = useLiveQuery(() => db.profiles.toArray(), []);

  const profileNames = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of profiles ?? []) {
      map[p.id] = p.name;
    }
    return map;
  }, [profiles]);

  // Detect likely duplicate URLs across imported profiles (FR-029)
  const duplicateUrls = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of bookmarks ?? []) {
      counts.set(b.normalizedUrl, (counts.get(b.normalizedUrl) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [url, count] of counts.entries()) {
      if (count > 1) dups.add(url);
    }
    return dups;
  }, [bookmarks]);

  const filteredAndSorted = React.useMemo(() => {
    const list = bookmarks ?? [];
    const q = query.trim().toLowerCase();

    const filtered = list.filter((b) => {
      if (profileFilter !== "all" && b.profileId !== profileFilter) return false;
      if (duplicatesOnly && !duplicateUrls.has(b.normalizedUrl)) return false;
      if (!q) return true;

      return (
        b.title.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q) ||
        b.domain.toLowerCase().includes(q) ||
        (b.description && b.description.toLowerCase().includes(q)) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "title":
          return a.title.localeCompare(b.title);
        case "domain":
          return a.domain.localeCompare(b.domain);
        case "dateAdded":
          return (b.dateAdded ?? 0) - (a.dateAdded ?? 0);
        case "profile":
          return (profileNames[a.profileId] ?? "").localeCompare(
            profileNames[b.profileId] ?? ""
          );
        case "updatedAt":
        default:
          return b.updatedAt - a.updatedAt;
      }
    });
  }, [bookmarks, query, profileFilter, duplicatesOnly, duplicateUrls, sortBy, profileNames]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedBookmarks = filteredAndSorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  React.useEffect(() => {
    setPage(1);
  }, [query, profileFilter, duplicatesOnly, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">All Bookmarks</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            {filteredAndSorted.length} bookmark
            {filteredAndSorted.length === 1 ? "" : "s"}
            {duplicateUrls.size > 0
              ? ` · ${duplicateUrls.size} duplicate URL group${duplicateUrls.size === 1 ? "" : "s"}`
              : ""}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingBookmark(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Bookmark
        </Button>
      </div>

      {/* Filter, Sort & View Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, URL, domain, description, or tag..."
            className="pl-9"
            aria-label="Filter bookmarks"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by profile"
            value={profileFilter}
            onChange={(e) => setProfileFilter(e.target.value)}
            className="h-9 rounded-md border border-[var(--input)] bg-[var(--background)] px-3 text-sm"
          >
            <option value="all">All Profiles</option>
            {(profiles ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort bookmarks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortField)}
            className="h-9 rounded-md border border-[var(--input)] bg-[var(--background)] px-3 text-sm"
          >
            <option value="updatedAt">Sort: Recently Updated</option>
            <option value="dateAdded">Sort: Date Added</option>
            <option value="title">Sort: Title (A–Z)</option>
            <option value="domain">Sort: Domain (A–Z)</option>
            <option value="profile">Sort: Profile</option>
          </select>

          <Button
            type="button"
            variant={duplicatesOnly ? "default" : "outline"}
            size="sm"
            className="h-9"
            onClick={() => setDuplicatesOnly((prev) => !prev)}
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicates
          </Button>

          <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--background)] p-0.5">
            <Button
              type="button"
              variant={view === "list" ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              aria-label="List view"
              onClick={() => setView("list")}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant={view === "grid" ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              aria-label="Grid view"
              onClick={() => setView("grid")}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {paginatedBookmarks.length > 0 ? (
        <>
          <BookmarkList
            bookmarks={paginatedBookmarks}
            profileNames={profileNames}
            duplicateUrls={duplicateUrls}
            view={view}
            onEdit={(bookmark) => {
              setEditingBookmark(bookmark);
              setFormOpen(true);
            }}
            onDelete={(bookmark) => setDeletingBookmark(bookmark)}
          />

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--border)] pt-4 text-sm">
              <span className="text-[var(--muted-foreground)]">
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {bookmarks && bookmarks.length > 0
                ? "No matching bookmarks"
                : "Your library is empty"}
            </CardTitle>
            <CardDescription>
              {bookmarks && bookmarks.length > 0
                ? "Try adjusting your search query or filters."
                : "Add a bookmark manually or import a Chrome profile to get started."}
            </CardDescription>
          </CardHeader>
          {(!bookmarks || bookmarks.length === 0) && (
            <CardContent>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditingBookmark(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Bookmark
              </Button>
            </CardContent>
          )}
        </Card>
      )}

      <BookmarkFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        bookmark={editingBookmark}
      />

      <DeleteBookmarkDialog
        open={Boolean(deletingBookmark)}
        onOpenChange={(open) => {
          if (!open) setDeletingBookmark(null);
        }}
        bookmark={deletingBookmark}
      />
    </div>
  );
}
