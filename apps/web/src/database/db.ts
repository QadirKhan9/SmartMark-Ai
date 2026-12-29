import Dexie, { type Table } from "dexie";
import type {
  Bookmark,
  Collection,
  CollectionItem,
  EmbeddingRecord,
  Folder,
  Profile,
  Setting,
  SyncLog,
} from "@smartmark/shared";

export const DEFAULT_LOCAL_PROFILE_ID = "local-default";

export class SmartMarkDatabase extends Dexie {
  profiles!: Table<Profile, string>;
  folders!: Table<Folder, string>;
  bookmarks!: Table<Bookmark, string>;
  embeddings!: Table<EmbeddingRecord, string>;
  collections!: Table<Collection, string>;
  collectionItems!: Table<CollectionItem, [string, string]>;
  syncLogs!: Table<SyncLog, string>;
  settings!: Table<Setting, string>;

  constructor() {
    super("SmartMarkDB");

    // Version 1: Initial local-first schema matching PRD Section 7.1
    this.version(1).stores({
      profiles: "id, name, source, sourceFingerprint, createdAt, lastImportedAt",
      folders: "id, profileId, sourceFolderId, parentId, title, createdAt",
      bookmarks:
        "id, profileId, folderId, sourceBookmarkId, normalizedUrl, domain, source, dateAdded, updatedAt, *tags",
      embeddings: "id, bookmarkId, modelId, textHash, createdAt",
      collections: "id, name, createdAt, updatedAt",
      collectionItems: "[collectionId+bookmarkId], collectionId, bookmarkId, createdAt",
      syncLogs: "id, profileId, operation, status, createdAt",
      settings: "key, updatedAt",
    });

    // Version 2: Add compound index for profile+folder queries and backfill missing tags arrays
    this.version(2)
      .stores({
        profiles: "id, name, source, sourceFingerprint, createdAt, lastImportedAt",
        folders: "id, profileId, sourceFolderId, parentId, title, createdAt",
        bookmarks:
          "id, profileId, folderId, [profileId+folderId], sourceBookmarkId, normalizedUrl, domain, source, dateAdded, updatedAt, *tags",
        embeddings: "id, bookmarkId, modelId, textHash, createdAt",
        collections: "id, name, createdAt, updatedAt",
        collectionItems: "[collectionId+bookmarkId], collectionId, bookmarkId, createdAt",
        syncLogs: "id, profileId, operation, status, createdAt",
        settings: "key, updatedAt",
      })
      .upgrade(async (tx) => {
        await tx
          .table("bookmarks")
          .toCollection()
          .modify((bookmark: Bookmark) => {
            if (!Array.isArray(bookmark.tags)) {
              bookmark.tags = [];
            }
          });
      });
  }
}

export const db = new SmartMarkDatabase();

/**
 * Ensures the default local profile exists for manually created bookmarks.
 */
export async function ensureDefaultProfile(): Promise<Profile> {
  const existing = await db.profiles.get(DEFAULT_LOCAL_PROFILE_ID);
  if (existing) {
    return existing;
  }

  const profile: Profile = {
    id: DEFAULT_LOCAL_PROFILE_ID,
    name: "Local Library",
    source: "local",
    createdAt: Date.now(),
  };

  await db.profiles.put(profile);
  return profile;
}

/**
 * Clears all local SmartMark data from IndexedDB and recreates the default profile.
 */
export async function clearAllLocalData(): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.profiles,
      db.folders,
      db.bookmarks,
      db.embeddings,
      db.collections,
      db.collectionItems,
      db.syncLogs,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.profiles.clear(),
        db.folders.clear(),
        db.bookmarks.clear(),
        db.embeddings.clear(),
        db.collections.clear(),
        db.collectionItems.clear(),
        db.syncLogs.clear(),
        db.settings.clear(),
      ]);
    }
  );
  await ensureDefaultProfile();
}
