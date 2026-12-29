import {
  validateLibraryBackup,
  type LibraryBackup,
} from "@smartmark/shared";
import { db } from "@/database/db";
import { isSafeHttpUrl } from "@/lib/url";

export type RestoreStrategy = "merge" | "replace";

export interface RestoreResult {
  strategy: RestoreStrategy;
  profiles: number;
  folders: number;
  bookmarks: number;
  collections: number;
  skippedUnsafeUrls: number;
}

export async function createLibraryBackup(): Promise<LibraryBackup> {
  const [profiles, folders, bookmarks, collections, collectionItems, settings] =
    await Promise.all([
      db.profiles.toArray(),
      db.folders.toArray(),
      db.bookmarks.toArray(),
      db.collections.toArray(),
      db.collectionItems.toArray(),
      db.settings.toArray(),
    ]);

  return {
    schemaVersion: 1,
    app: "smartmark-ai",
    exportedAt: Date.now(),
    profiles,
    folders,
    bookmarks,
    collections,
    collectionItems,
    settings,
  };
}

export function downloadBackupFile(backup: LibraryBackup): void {
  const datePart = new Date(backup.exportedAt).toISOString().slice(0, 10);
  const filename = `smartmark-backup-${datePart}.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAndValidateBackup(raw: unknown): LibraryBackup {
  const result = validateLibraryBackup(raw);
  if (!result.success) {
    throw new Error(result.error);
  }
  return result.data;
}

export async function restoreLibraryBackup(
  backup: LibraryBackup,
  strategy: RestoreStrategy = "merge"
): Promise<RestoreResult> {
  const safeBookmarks = backup.bookmarks.filter((b) => isSafeHttpUrl(b.url));
  const skippedUnsafeUrls = backup.bookmarks.length - safeBookmarks.length;

  await db.transaction(
    "rw",
    [
      db.profiles,
      db.folders,
      db.bookmarks,
      db.collections,
      db.collectionItems,
      db.settings,
    ],
    async () => {
      if (strategy === "replace") {
        await Promise.all([
          db.profiles.clear(),
          db.folders.clear(),
          db.bookmarks.clear(),
          db.collections.clear(),
          db.collectionItems.clear(),
          db.settings.clear(),
        ]);
      }

      if (backup.profiles.length > 0) {
        await db.profiles.bulkPut(backup.profiles);
      }
      if (backup.folders.length > 0) {
        await db.folders.bulkPut(backup.folders);
      }
      if (safeBookmarks.length > 0) {
        await db.bookmarks.bulkPut(safeBookmarks);
      }
      if (backup.collections.length > 0) {
        await db.collections.bulkPut(backup.collections);
      }
      if (backup.collectionItems.length > 0) {
        await db.collectionItems.bulkPut(backup.collectionItems);
      }
      if (backup.settings && backup.settings.length > 0) {
        await db.settings.bulkPut(backup.settings);
      }
    }
  );

  return {
    strategy,
    profiles: backup.profiles.length,
    folders: backup.folders.length,
    bookmarks: safeBookmarks.length,
    collections: backup.collections.length,
    skippedUnsafeUrls,
  };
}
