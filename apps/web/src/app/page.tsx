"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Chrome, Plus } from "lucide-react";
import type { Bookmark } from "@smartmark/shared";
import { db, ensureDefaultProfile } from "@/database/db";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FadeIn,
  StaggerContainer,
  StaggerItem,
} from "@/components/ui/motion-primitives";
import { BookmarkActivityChart } from "@/components/dashboard/bookmark-activity-chart";
import { BookmarksDataTable } from "@/components/dashboard/bookmarks-data-table";
import { BookmarkFormDialog } from "@/components/bookmarks/bookmark-form-dialog";
import { DeleteBookmarkDialog } from "@/components/bookmarks/delete-bookmark-dialog";

export default function DashboardPage() {
  const [selectedProfileId, setSelectedProfileId] = React.useState<string>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingBookmark, setEditingBookmark] = React.useState<Bookmark | null>(null);
  const [deletingBookmark, setDeletingBookmark] = React.useState<Bookmark | null>(null);

  React.useEffect(() => {
    void ensureDefaultProfile();
  }, []);

  const profiles = useLiveQuery(
    () => db.profiles.orderBy("createdAt").toArray(),
    []
  );
  const allBookmarks = useLiveQuery(
    () => db.bookmarks.orderBy("updatedAt").reverse().toArray(),
    []
  );
  const allFolders = useLiveQuery(() => db.folders.toArray(), []);
  const collectionsCount = useLiveQuery(() => db.collections.count(), []);

  const profileNames = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of profiles ?? []) {
      map[p.id] = p.name;
    }
    return map;
  }, [profiles]);

  const countsByProfile = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of allBookmarks ?? []) {
      map[b.profileId] = (map[b.profileId] ?? 0) + 1;
    }
    return map;
  }, [allBookmarks]);

  const scopedBookmarks = React.useMemo(() => {
    const list = allBookmarks ?? [];
    if (selectedProfileId === "all") return list;
    return list.filter((b) => b.profileId === selectedProfileId);
  }, [allBookmarks, selectedProfileId]);

  const scopedFoldersCount = React.useMemo(() => {
    const list = allFolders ?? [];
    if (selectedProfileId === "all") return list.length;
    return list.filter((f) => f.profileId === selectedProfileId).length;
  }, [allFolders, selectedProfileId]);

  const activeProfileName =
    selectedProfileId === "all"
      ? "All profiles"
      : profileNames[selectedProfileId] ?? "Profile";

  const statCards = [
    {
      label:
        selectedProfileId === "all"
          ? "Saved bookmarks"
          : `${activeProfileName} bookmarks`,
      value: scopedBookmarks.length,
      detail: "Stored in local IndexedDB",
    },
    {
      label: "Profiles",
      value: profiles?.length ?? 0,
      detail:
        selectedProfileId === "all"
          ? "Consolidated in this library"
          : `Filtered to ${activeProfileName}`,
    },
    {
      label: "Folders",
      value: scopedFoldersCount,
      detail: "Nested Chrome hierarchy",
    },
    {
      label: "Collections",
      value: collectionsCount ?? 0,
      detail: "Cross-profile groupings",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <FadeIn className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-[28px] font-medium leading-[1.15] tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Local bookmark library across your Chrome profiles
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/profiles"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 text-sm font-medium text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--accent)]"
          >
            <Chrome className="h-4 w-4 text-[var(--muted-foreground)]" strokeWidth={1.5} />
            Import Profile
          </Link>
          <Button
            type="button"
            onClick={() => {
              setEditingBookmark(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Add Bookmark
          </Button>
        </div>
      </FadeIn>

      {/* Profile Switcher */}
      <FadeIn delay={0.04}>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={selectedProfileId === "all" ? "default" : "outline"}
            onClick={() => setSelectedProfileId("all")}
            className="gap-2"
          >
            <span>All Profiles</span>
            <span className="font-mono text-xs tabular-nums opacity-70">
              {allBookmarks?.length ?? 0}
            </span>
          </Button>
          {(profiles ?? []).map((p) => (
            <Button
              key={p.id}
              type="button"
              size="sm"
              variant={selectedProfileId === p.id ? "default" : "outline"}
              onClick={() => setSelectedProfileId(p.id)}
              className="gap-2"
            >
              <span>{p.name}</span>
              <span className="font-mono text-xs tabular-nums opacity-70">
                {countsByProfile[p.id] ?? 0}
              </span>
            </Button>
          ))}
        </div>
      </FadeIn>

      {/* Stat Cards — numbers, label, and quiet comparison */}
      <StaggerContainer className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((item) => (
          <StaggerItem key={item.label}>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs font-normal">
                  {item.label}
                </CardDescription>
                <CardTitle className="pt-1 text-[28px] font-medium leading-none tabular-nums">
                  {item.value}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {item.detail}
                </p>
              </CardContent>
            </Card>
          </StaggerItem>
        ))}
      </StaggerContainer>

      {/* Primary Chart */}
      <FadeIn delay={0.08}>
        <BookmarkActivityChart bookmarks={scopedBookmarks} />
      </FadeIn>

      {/* Bookmarks Table */}
      <FadeIn delay={0.12}>
        <BookmarksDataTable
          bookmarks={scopedBookmarks}
          profileNames={profileNames}
          onAdd={() => {
            setEditingBookmark(null);
            setFormOpen(true);
          }}
          onEdit={(bookmark) => {
            setEditingBookmark(bookmark);
            setFormOpen(true);
          }}
          onDelete={(bookmark) => setDeletingBookmark(bookmark)}
        />
      </FadeIn>

      <BookmarkFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        bookmark={editingBookmark}
        defaultProfileId={selectedProfileId}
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
