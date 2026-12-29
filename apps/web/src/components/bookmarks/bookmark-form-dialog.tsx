"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { Bookmark } from "@smartmark/shared";
import { db, DEFAULT_LOCAL_PROFILE_ID } from "@/database/db";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { createBookmark, updateBookmark } from "@/services/bookmark-service";

interface BookmarkFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookmark?: Bookmark | null;
  defaultProfileId?: string;
  onSaved?: (bookmark: Bookmark) => void;
}

export function BookmarkFormDialog({
  open,
  onOpenChange,
  bookmark,
  defaultProfileId,
  onSaved,
}: BookmarkFormDialogProps) {
  const isEditing = Boolean(bookmark);
  const profiles = useLiveQuery(() => db.profiles.orderBy("createdAt").toArray(), []);

  const [title, setTitle] = React.useState("");
  const [url, setUrl] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [tagsInput, setTagsInput] = React.useState("");
  const [profileId, setProfileId] = React.useState(DEFAULT_LOCAL_PROFILE_ID);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setTitle(bookmark?.title ?? "");
      setUrl(bookmark?.url ?? "");
      setDescription(bookmark?.description ?? "");
      setTagsInput(bookmark?.tags.join(", ") ?? "");
      setProfileId(
        bookmark?.profileId ??
          (defaultProfileId && defaultProfileId !== "all"
            ? defaultProfileId
            : DEFAULT_LOCAL_PROFILE_ID)
      );
      setError(null);
    }
  }, [open, bookmark, defaultProfileId]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const saved = bookmark
        ? await updateBookmark(bookmark.id, {
            title,
            url,
            description,
            tags,
          })
        : await createBookmark({
            title,
            url,
            description,
            tags,
            profileId,
          });

      onSaved?.(saved);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save bookmark.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? "Edit Bookmark" : "Add Bookmark"}
      description={
        isEditing
          ? "Update SmartMark metadata stored locally in your browser."
          : "Save a bookmark directly to your local SmartMark library."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-md border border-[var(--destructive)]/40 bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="bookmark-title">Title</Label>
          <Input
            id="bookmark-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Dexie.js Documentation"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bookmark-url">URL</Label>
          <Input
            id="bookmark-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://dexie.org"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bookmark-description">Description (optional)</Label>
          <Textarea
            id="bookmark-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes about what this resource covers..."
            rows={3}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bookmark-tags">Tags (comma-separated)</Label>
          <Input
            id="bookmark-tags"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="indexeddb, typescript, docs"
          />
        </div>

        {!isEditing && profiles && profiles.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="bookmark-profile">Profile</Label>
            <select
              id="bookmark-profile"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-[var(--input)] bg-[var(--background)] px-3 text-sm"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : isEditing ? "Save Changes" : "Add Bookmark"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
