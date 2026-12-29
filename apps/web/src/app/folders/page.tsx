"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronDown,
  ChevronRight,
  Folder as FolderIcon,
  FolderOpen,
} from "lucide-react";
import type { Bookmark, Folder } from "@smartmark/shared";
import { db } from "@/database/db";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FadeIn } from "@/components/ui/motion-primitives";
import { BookmarkList } from "@/components/bookmarks/bookmark-list";
import { BookmarkFormDialog } from "@/components/bookmarks/bookmark-form-dialog";
import { DeleteBookmarkDialog } from "@/components/bookmarks/delete-bookmark-dialog";

export default function FoldersPage() {
  const [selectedProfileId, setSelectedProfileId] = React.useState<string>("all");
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(
    null
  );
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const [editingBookmark, setEditingBookmark] = React.useState<Bookmark | null>(
    null
  );
  const [deletingBookmark, setDeletingBookmark] =
    React.useState<Bookmark | null>(null);

  const profiles = useLiveQuery(() => db.profiles.toArray(), []);
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []);

  const profileNames = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of profiles ?? []) {
      map[p.id] = p.name;
    }
    return map;
  }, [profiles]);

  const filteredFolders = React.useMemo(() => {
    const list = folders ?? [];
    if (selectedProfileId === "all") return list;
    return list.filter((f) => f.profileId === selectedProfileId);
  }, [folders, selectedProfileId]);

  const childrenByParent = React.useMemo(() => {
    const map = new Map<string | null, Folder[]>();
    for (const f of filteredFolders) {
      const key = f.parentId ?? null;
      const arr = map.get(key) ?? [];
      arr.push(f);
      map.set(key, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.title.localeCompare(b.title));
    }
    return map;
  }, [filteredFolders]);

  const bookmarkCountByFolder = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of bookmarks ?? []) {
      if (b.folderId) {
        map[b.folderId] = (map[b.folderId] ?? 0) + 1;
      }
    }
    return map;
  }, [bookmarks]);

  const selectedFolder =
    filteredFolders.find((f) => f.id === selectedFolderId) ?? null;

  const visibleBookmarks = React.useMemo(() => {
    const list = bookmarks ?? [];
    if (selectedFolderId) {
      return list.filter((b) => b.folderId === selectedFolderId);
    }
    if (selectedProfileId !== "all") {
      return list.filter(
        (b) => b.profileId === selectedProfileId && b.folderId === null
      );
    }
    return list.filter((b) => b.folderId === null);
  }, [bookmarks, selectedFolderId, selectedProfileId]);

  function toggleExpand(folderId: string) {
    setExpanded((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  }

  function renderTree(parentId: string | null, depth = 0): React.ReactNode {
    const nodes = childrenByParent.get(parentId) ?? [];
    if (nodes.length === 0) return null;

    return nodes.map((folder) => {
      const hasChildren = (childrenByParent.get(folder.id) ?? []).length > 0;
      const isExpanded = Boolean(expanded[folder.id]);
      const isSelected = selectedFolderId === folder.id;
      const count = bookmarkCountByFolder[folder.id] ?? 0;

      return (
        <div key={folder.id}>
          <div
            className={`flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-sm transition-colors cursor-pointer ${
              isSelected
                ? "bg-[var(--secondary)] font-medium text-[var(--foreground)]"
                : "text-[var(--muted-foreground)] hover:bg-[var(--accent)]/60 hover:text-[var(--foreground)]"
            }`}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            onClick={() => {
              setSelectedFolderId(folder.id);
              if (hasChildren && !isExpanded) {
                toggleExpand(folder.id);
              }
            }}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              {hasChildren ? (
                <button
                  type="button"
                  aria-label={isExpanded ? "Collapse folder" : "Expand folder"}
                  className="p-0.5 hover:text-[var(--foreground)]"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(folder.id);
                  }}
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4 shrink-0" />
              )}
              {isSelected ? (
                <FolderOpen className="h-4 w-4 shrink-0" />
              ) : (
                <FolderIcon className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{folder.title}</span>
            </div>
            {count > 0 && (
              <Badge variant="outline" className="text-[10px]">
                {count}
              </Badge>
            )}
          </div>
          {hasChildren && isExpanded && renderTree(folder.id, depth + 1)}
        </div>
      );
    });
  }

  return (
    <div className="space-y-6">
      <FadeIn className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Folders</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Explore nested Chrome bookmark folder hierarchies preserved on
            import.
          </p>
        </div>

        <select
          aria-label="Filter folders by profile"
          value={selectedProfileId}
          onChange={(e) => {
            setSelectedProfileId(e.target.value);
            setSelectedFolderId(null);
          }}
          className="h-9 rounded-md border border-[var(--input)] bg-[var(--background)] px-3 text-sm"
        >
          <option value="all">All Profiles</option>
          {(profiles ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </FadeIn>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Folder Tree</CardTitle>
            <CardDescription>
              {filteredFolders.length} folder
              {filteredFolders.length === 1 ? "" : "s"}
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[540px] space-y-1 overflow-y-auto">
            <div
              className={`flex items-center justify-between rounded-md px-2 py-1.5 text-sm cursor-pointer ${
                selectedFolderId === null
                  ? "bg-[var(--secondary)] font-medium text-[var(--foreground)]"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--accent)]/60"
              }`}
              onClick={() => setSelectedFolderId(null)}
            >
              <span>Unfiled / Root Bookmarks</span>
            </div>
            {filteredFolders.length > 0 ? (
              renderTree(null)
            ) : (
              <p className="px-2 py-4 text-xs text-[var(--muted-foreground)]">
                No imported folders yet. Import a Chrome profile in Chrome
                Profiles to see its folder tree.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {selectedFolder
                  ? selectedFolder.title
                  : "Unfiled / Root Bookmarks"}
              </CardTitle>
              <CardDescription>
                {selectedFolder
                  ? `${profileNames[selectedFolder.profileId] ?? "Profile"} · ${visibleBookmarks.length} bookmark${visibleBookmarks.length === 1 ? "" : "s"}`
                  : `${visibleBookmarks.length} bookmark${visibleBookmarks.length === 1 ? "" : "s"} without a folder`}
              </CardDescription>
            </CardHeader>
          </Card>

          {visibleBookmarks.length > 0 ? (
            <BookmarkList
              bookmarks={visibleBookmarks}
              profileNames={profileNames}
              onEdit={(b) => setEditingBookmark(b)}
              onDelete={(b) => setDeletingBookmark(b)}
            />
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[var(--muted-foreground)]">
                No bookmarks in this folder.
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <BookmarkFormDialog
        open={Boolean(editingBookmark)}
        onOpenChange={(open) => {
          if (!open) setEditingBookmark(null);
        }}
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
