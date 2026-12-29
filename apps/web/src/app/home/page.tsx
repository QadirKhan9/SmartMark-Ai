"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  Bookmark,
  Chrome,
  Database,
  LayoutDashboard,
  Plus,
} from "lucide-react";
import { db, ensureDefaultProfile } from "@/database/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FadeIn } from "@/components/ui/motion-primitives";
import { BookmarkFormDialog } from "@/components/bookmarks/bookmark-form-dialog";

export default function HomePage() {
  const [formOpen, setFormOpen] = React.useState(false);

  React.useEffect(() => {
    void ensureDefaultProfile();
  }, []);

  const stats = useLiveQuery(async () => {
    const [bookmarks, profiles, folders] = await Promise.all([
      db.bookmarks.count(),
      db.profiles.count(),
      db.folders.count(),
    ]);
    return { bookmarks, profiles, folders };
  }, []);

  return (
    <div className="space-y-10 pb-8">
      {/* Hero section */}
      <FadeIn className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 sm:p-10">
        <div className="relative z-10 max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5 px-2.5 py-1">
              <Database className="h-3 w-3" />
              Local-First · IndexedDB
            </Badge>
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Find any saved bookmark by what you remember, not just its exact title.
          </h1>

          <p className="text-base leading-relaxed text-[var(--muted-foreground)]">
            SmartMark AI consolidates bookmarks across Chrome profiles into one
            fast, private library on your device—combining keyword matching,
            local semantic search, and optional web fallback.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="button" size="lg" onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Bookmark
            </Button>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--background)] px-5 text-sm font-medium transition-colors hover:bg-[var(--accent)]"
            >
              <LayoutDashboard className="h-4 w-4" />
              Open Dashboard
            </Link>
            <Link
              href="/bookmarks"
              className="inline-flex h-10 items-center justify-center gap-1.5 px-3 text-sm font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
            >
              Browse Library
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </FadeIn>

      {/* Live local library snapshot */}
      <FadeIn delay={0.08}>
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Your Local Library Snapshot</CardTitle>
              <CardDescription>
                Live counts stored directly in your browser&apos;s IndexedDB.
              </CardDescription>
            </div>
            <Link
              href="/bookmarks"
              className="inline-flex items-center gap-1 text-sm font-medium hover:underline"
            >
              Manage bookmarks
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                <Bookmark className="h-3.5 w-3.5" />
                Saved Bookmarks
              </div>
              <p className="mt-2 text-2xl font-bold">{stats?.bookmarks ?? 0}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                <Chrome className="h-3.5 w-3.5" />
                Profiles
              </div>
              <p className="mt-2 text-2xl font-bold">{stats?.profiles ?? 0}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                <Database className="h-3.5 w-3.5" />
                Folders
              </div>
              <p className="mt-2 text-2xl font-bold">{stats?.folders ?? 0}</p>
            </div>
          </CardContent>
        </Card>
      </FadeIn>

      <BookmarkFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
