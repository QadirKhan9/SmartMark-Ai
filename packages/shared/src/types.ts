export type ProfileSource = "chrome-extension" | "json-import" | "local";
export type BookmarkSource = "chrome" | "manual" | "json-import";
export type ThemePreference = "light" | "dark" | "system";

export interface Profile {
  id: string;
  name: string;
  source: ProfileSource;
  sourceFingerprint?: string;
  createdAt: number;
  lastImportedAt?: number;
}

export interface Folder {
  id: string;
  profileId: string;
  sourceFolderId?: string;
  parentId: string | null;
  title: string;
  createdAt: number;
}

export interface Bookmark {
  id: string;
  profileId: string;
  folderId: string | null;
  sourceBookmarkId?: string;

  title: string;
  url: string;
  normalizedUrl: string;
  domain: string;
  description?: string;
  tags: string[];

  source: BookmarkSource;

  dateAdded?: number;
  updatedAt: number;
  contentHash?: string;
}

export interface EmbeddingRecord {
  id: string;
  bookmarkId: string;
  modelId: string;
  textHash: string;
  vector: number[];
  createdAt: number;
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CollectionItem {
  collectionId: string;
  bookmarkId: string;
  createdAt: number;
}

export interface SyncLog {
  id: string;
  profileId: string;
  operation: "import" | "refresh" | "export" | "restore";
  status: "success" | "partial" | "error";
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  createdAt: number;
}

export interface Setting {
  key: string;
  value: unknown;
  updatedAt: number;
}
