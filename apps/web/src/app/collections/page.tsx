"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Collection } from "@smartmark/shared";
import { db } from "@/database/db";
import {
  assignBookmarkToCollection,
  createCollection,
  deleteCollection,
  removeBookmarkFromCollection,
  updateCollection,
} from "@/services/collection-service";
import { isSafeHttpUrl } from "@/lib/url";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FadeIn } from "@/components/ui/motion-primitives";

export default function CollectionsPage() {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Collection | null>(null);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  const [assignOpen, setAssignOpen] = React.useState(false);
  const [assignQuery, setAssignQuery] = React.useState("");

  const collections = useLiveQuery(
    () => db.collections.orderBy("updatedAt").reverse().toArray(),
    []
  );
  const collectionItems = useLiveQuery(() => db.collectionItems.toArray(), []);
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []);

  React.useEffect(() => {
    if (!selectedId && collections && collections.length > 0) {
      setSelectedId(collections[0].id);
    }
  }, [collections, selectedId]);

  const bookmarkMap = React.useMemo(() => {
    const map = new Map<string, NonNullable<typeof bookmarks>[number]>();
    for (const b of bookmarks ?? []) {
      map.set(b.id, b);
    }
    return map;
  }, [bookmarks]);

  const itemsByCollection = React.useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const item of collectionItems ?? []) {
      map[item.collectionId] ??= [];
      map[item.collectionId].push(item.bookmarkId);
    }
    return map;
  }, [collectionItems]);

  const activeCollection =
    collections?.find((c) => c.id === selectedId) ?? null;

  const activeBookmarkIds = React.useMemo(
    () => (activeCollection ? itemsByCollection[activeCollection.id] ?? [] : []),
    [activeCollection, itemsByCollection]
  );

  const activeBookmarks = React.useMemo(
    () =>
      activeBookmarkIds
        .map((id) => bookmarkMap.get(id))
        .filter((b): b is NonNullable<typeof b> => Boolean(b)),
    [activeBookmarkIds, bookmarkMap]
  );

  const assignableBookmarks = React.useMemo(() => {
    const assigned = new Set(activeBookmarkIds);
    const q = assignQuery.trim().toLowerCase();
    return (bookmarks ?? [])
      .filter((b) => !assigned.has(b.id))
      .filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.domain.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [bookmarks, activeBookmarkIds, assignQuery]);

  function openCreate() {
    setEditing(null);
    setName("");
    setDescription("");
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(col: Collection) {
    setEditing(col);
    setName(col.name);
    setDescription(col.description ?? "");
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSaveCollection(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      if (editing) {
        await updateCollection(editing.id, { name, description });
      } else {
        const created = await createCollection(name, description);
        setSelectedId(created.id);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save collection."
      );
    }
  }

  async function handleDeleteCollection(col: Collection) {
    await deleteCollection(col.id);
    if (selectedId === col.id) {
      setSelectedId(null);
    }
  }

  return (
    <div className="space-y-6">
      <FadeIn className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Collections</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Group bookmarks across Chrome profiles into curated SmartMark
            collections.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Collection
        </Button>
      </FadeIn>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Collections Sidebar List */}
        <div className="space-y-3 lg:col-span-4">
          {collections && collections.length > 0 ? (
            collections.map((col) => {
              const count = (itemsByCollection[col.id] ?? []).length;
              const isSelected = activeCollection?.id === col.id;
              return (
                <Card
                  key={col.id}
                  onClick={() => setSelectedId(col.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? "border-[var(--primary)] bg-[var(--secondary)]/40"
                      : "hover:bg-[var(--accent)]/40"
                  }`}
                >
                  <CardHeader className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-sm">
                          {col.name}
                        </CardTitle>
                        {col.description && (
                          <CardDescription className="mt-1 line-clamp-2 text-xs">
                            {col.description}
                          </CardDescription>
                        )}
                      </div>
                      <Badge variant="secondary">{count}</Badge>
                    </div>
                    <div
                      className="flex items-center gap-1 pt-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => openEdit(col)}
                      >
                        <Pencil className="h-3 w-3" />
                        Rename
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-[var(--destructive)]"
                        onClick={() => handleDeleteCollection(col)}
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  </CardHeader>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers className="h-4 w-4" />
                  No collections yet
                </CardTitle>
                <CardDescription>
                  Create a collection to organize bookmarks by project or topic.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>

        {/* Active Collection Bookmarks */}
        <div className="lg:col-span-8">
          {activeCollection ? (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-lg">
                    {activeCollection.name}
                  </CardTitle>
                  <CardDescription>
                    {activeCollection.description ??
                      `${activeBookmarks.length} bookmark${activeBookmarks.length === 1 ? "" : "s"} in this collection`}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setAssignQuery("");
                    setAssignOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add Bookmarks
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {activeBookmarks.length > 0 ? (
                  activeBookmarks.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-[var(--border)] p-3"
                    >
                      <div className="min-w-0 flex-1">
                        {isSafeHttpUrl(b.url) ? (
                          <a
                            href={b.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
                          >
                            <span className="truncate">{b.title}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                          </a>
                        ) : (
                          <span className="text-sm font-medium">{b.title}</span>
                        )}
                        <p className="truncate text-xs text-[var(--muted-foreground)]">
                          {b.domain}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        title="Remove from collection"
                        onClick={() =>
                          removeBookmarkFromCollection(
                            activeCollection.id,
                            b.id
                          )
                        }
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
                    No bookmarks assigned to this collection yet.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Select a collection</CardTitle>
                <CardDescription>
                  Choose or create a collection on the left to view and assign
                  bookmarks.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      </div>

      {/* Create/Edit Collection Dialog */}
      <Dialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit Collection" : "New Collection"}
      >
        <form onSubmit={handleSaveCollection} className="space-y-4">
          {formError && (
            <p className="text-sm text-[var(--destructive)]">{formError}</p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="collection-name">Name</Label>
            <Input
              id="collection-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. AI Research Papers"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="collection-desc">Description (optional)</Label>
            <Textarea
              id="collection-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editing ? "Save Changes" : "Create Collection"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Assign Bookmarks Dialog */}
      <Dialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title={`Add Bookmarks to ${activeCollection?.name ?? "Collection"}`}
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              value={assignQuery}
              onChange={(e) => setAssignQuery(e.target.value)}
              placeholder="Search your bookmarks..."
              className="pl-9"
            />
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {assignableBookmarks.length > 0 ? (
              assignableBookmarks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] p-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{b.title}</p>
                    <p className="truncate text-xs text-[var(--muted-foreground)]">
                      {b.domain}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      activeCollection &&
                      assignBookmarkToCollection(activeCollection.id, b.id)
                    }
                  >
                    Add
                  </Button>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">
                No unassigned bookmarks match your search.
              </p>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
