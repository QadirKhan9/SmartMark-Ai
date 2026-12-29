"use client";

import * as React from "react";
import type { Bookmark } from "@smartmark/shared";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { deleteBookmark } from "@/services/bookmark-service";

interface DeleteBookmarkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookmark: Bookmark | null;
  onDeleted?: () => void;
}

export function DeleteBookmarkDialog({
  open,
  onOpenChange,
  bookmark,
  onDeleted,
}: DeleteBookmarkDialogProps) {
  const [deleting, setDeleting] = React.useState(false);

  async function handleDelete() {
    if (!bookmark) return;
    setDeleting(true);
    try {
      await deleteBookmark(bookmark.id);
      onDeleted?.();
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Remove Bookmark"
      description="This removes the record from your SmartMark library only. Your original Chrome bookmark will not be affected."
    >
      {bookmark && (
        <div className="space-y-4">
          <div className="rounded-md border border-[var(--border)] bg-[var(--muted)]/50 p-3 text-sm">
            <p className="font-medium">{bookmark.title}</p>
            <p className="mt-0.5 truncate text-xs text-[var(--muted-foreground)]">
              {bookmark.url}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Removing..." : "Remove"}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
