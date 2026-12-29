import {
  validateImportPayload,
  type Bookmark,
  type BookmarkImportPayload,
  type Folder,
  type Profile,
  type SyncLog,
} from "@smartmark/shared";
import { db, DEFAULT_LOCAL_PROFILE_ID } from "@/database/db";
import { validateAndNormalizeUrl } from "@/lib/url";

export interface ImportProgress {
  percent: number;
  message: string;
}

export interface ImportReport {
  profileId: string;
  profileName: string;
  importedBookmarks: number;
  updatedBookmarks: number;
  skippedBookmarks: number;
  errorCount: number;
  importedFolders: number;
  errors: string[];
}

export async function importBookmarkPayload(
  rawPayload: unknown,
  options?: {
    overrideProfileName?: string;
    onProgress?: (progress: ImportProgress) => void;
  }
): Promise<ImportReport> {
  const onProgress = options?.onProgress;
  onProgress?.({ percent: 10, message: "Validating import payload..." });

  const validation = validateImportPayload(rawPayload);
  if (!validation.success) {
    throw new Error(validation.error);
  }

  const payload: BookmarkImportPayload = validation.data;
  const now = Date.now();
  const profileId = payload.profile.id;
  const errors: string[] = [];

  onProgress?.({ percent: 25, message: "Preparing folders and bookmarks..." });

  const report = await db.transaction(
    "rw",
    db.profiles,
    db.folders,
    db.bookmarks,
    db.syncLogs,
    async () => {
      // 1. Upsert Profile (never silently overwrite user-edited name unless override provided)
      const existingProfile = await db.profiles.get(profileId);
      const profileName =
        options?.overrideProfileName?.trim() ||
        existingProfile?.name ||
        payload.profile.name;

      const profileRecord: Profile = {
        id: profileId,
        name: profileName,
        source: payload.profile.source,
        sourceFingerprint: payload.profile.id,
        createdAt: existingProfile?.createdAt ?? now,
        lastImportedAt: now,
      };
      await db.profiles.put(profileRecord);

      // 2. Map folders idempotently by (profileId, sourceFolderId)
      const existingFolders = await db.folders
        .where("profileId")
        .equals(profileId)
        .toArray();
      const folderBySourceId = new Map<string, Folder>();
      for (const f of existingFolders) {
        if (f.sourceFolderId) {
          folderBySourceId.set(f.sourceFolderId, f);
        }
      }

      // First pass: ensure every imported folder has a stable SmartMark ID
      const incomingFolderIds = new Map<string, string>();
      for (const f of payload.folders) {
        const existing = folderBySourceId.get(f.sourceId);
        incomingFolderIds.set(f.sourceId, existing?.id ?? crypto.randomUUID());
      }

      let importedFolders = 0;
      const foldersToPut: Folder[] = [];
      for (const f of payload.folders) {
        const folderId = incomingFolderIds.get(f.sourceId)!;
        let parentId: string | null = null;

        if (f.parentSourceId) {
          const resolvedParent =
            incomingFolderIds.get(f.parentSourceId) ??
            folderBySourceId.get(f.parentSourceId)?.id ??
            null;

          if (!resolvedParent) {
            errors.push(
              `Folder "${f.title}" had missing parent (${f.parentSourceId}); placed at root.`
            );
          }
          parentId = resolvedParent;
        }

        const existing = folderBySourceId.get(f.sourceId);
        if (!existing) importedFolders++;

        foldersToPut.push({
          id: folderId,
          profileId,
          sourceFolderId: f.sourceId,
          parentId,
          title: f.title || "Untitled Folder",
          createdAt: existing?.createdAt ?? now,
        });
      }

      if (foldersToPut.length > 0) {
        await db.folders.bulkPut(foldersToPut);
      }

      onProgress?.({ percent: 60, message: "Importing bookmarks..." });

      // 3. Map bookmarks idempotently by (profileId, sourceBookmarkId)
      const existingBookmarks = await db.bookmarks
        .where("profileId")
        .equals(profileId)
        .toArray();
      const bookmarkBySourceId = new Map<string, Bookmark>();
      for (const b of existingBookmarks) {
        if (b.sourceBookmarkId) {
          bookmarkBySourceId.set(b.sourceBookmarkId, b);
        }
      }

      let importedBookmarks = 0;
      let updatedBookmarks = 0;
      let skippedBookmarks = 0;
      const bookmarksToPut: Bookmark[] = [];

      for (const b of payload.bookmarks) {
        const parsedUrl = validateAndNormalizeUrl(b.url);
        if (!parsedUrl.valid) {
          errors.push(
            `Skipped unsafe/invalid URL for "${b.title}": ${parsedUrl.error ?? b.url}`
          );
          continue;
        }

        let folderId: string | null = null;
        if (b.parentSourceId) {
          folderId =
            incomingFolderIds.get(b.parentSourceId) ??
            folderBySourceId.get(b.parentSourceId)?.id ??
            null;
          if (!folderId) {
            errors.push(
              `Bookmark "${b.title}" had missing folder (${b.parentSourceId}); placed in unfiled.`
            );
          }
        }

        const existing = bookmarkBySourceId.get(b.sourceId);
        const nextTitle = b.title.trim() || parsedUrl.domain || parsedUrl.url;

        if (existing) {
          const unchanged =
            existing.title === nextTitle &&
            existing.url === parsedUrl.url &&
            existing.folderId === folderId;

          if (unchanged) {
            skippedBookmarks++;
            continue;
          }

          updatedBookmarks++;
          bookmarksToPut.push({
            ...existing,
            title: nextTitle,
            url: parsedUrl.url,
            normalizedUrl: parsedUrl.normalizedUrl,
            domain: parsedUrl.domain,
            folderId,
            updatedAt: now,
          });
        } else {
          importedBookmarks++;
          bookmarksToPut.push({
            id: crypto.randomUUID(),
            profileId,
            folderId,
            sourceBookmarkId: b.sourceId,
            title: nextTitle,
            url: parsedUrl.url,
            normalizedUrl: parsedUrl.normalizedUrl,
            domain: parsedUrl.domain,
            tags: [],
            source:
              payload.profile.source === "chrome-extension"
                ? "chrome"
                : "json-import",
            dateAdded: b.dateAdded ?? now,
            updatedAt: now,
          });
        }
      }

      if (bookmarksToPut.length > 0) {
        await db.bookmarks.bulkPut(bookmarksToPut);
      }

      const log: SyncLog = {
        id: crypto.randomUUID(),
        profileId,
        operation: "import",
        status: errors.length > 0 ? "partial" : "success",
        importedCount: importedBookmarks + updatedBookmarks,
        skippedCount: skippedBookmarks,
        errorCount: errors.length,
        createdAt: now,
      };
      await db.syncLogs.add(log);

      return {
        profileId,
        profileName,
        importedBookmarks,
        updatedBookmarks,
        skippedBookmarks,
        errorCount: errors.length,
        importedFolders,
        errors,
      };
    }
  );

  onProgress?.({ percent: 100, message: "Import complete." });
  return report;
}

export async function renameProfile(
  profileId: string,
  newName: string
): Promise<void> {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw new Error("Profile name cannot be empty.");
  }
  await db.profiles.update(profileId, { name: trimmed });
}

export async function deleteProfile(profileId: string): Promise<void> {
  if (profileId === DEFAULT_LOCAL_PROFILE_ID) {
    throw new Error("The default Local Library profile cannot be deleted.");
  }

  await db.transaction(
    "rw",
    [
      db.profiles,
      db.folders,
      db.bookmarks,
      db.embeddings,
      db.collectionItems,
      db.syncLogs,
    ],
    async () => {
      const profileBookmarks = await db.bookmarks
        .where("profileId")
        .equals(profileId)
        .primaryKeys();

      if (profileBookmarks.length > 0) {
        await db.embeddings.where("bookmarkId").anyOf(profileBookmarks).delete();
        await db.collectionItems
          .where("bookmarkId")
          .anyOf(profileBookmarks)
          .delete();
      }

      await db.bookmarks.where("profileId").equals(profileId).delete();
      await db.folders.where("profileId").equals(profileId).delete();
      await db.syncLogs.where("profileId").equals(profileId).delete();
      await db.profiles.delete(profileId);
    }
  );
}

export async function listSyncLogs(): Promise<SyncLog[]> {
  return db.syncLogs.orderBy("createdAt").reverse().limit(15).toArray();
}
