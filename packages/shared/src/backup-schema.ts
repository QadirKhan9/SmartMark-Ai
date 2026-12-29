import { z } from "zod";

const BackupProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  source: z.enum(["chrome-extension", "json-import", "local"]),
  sourceFingerprint: z.string().optional(),
  createdAt: z.number(),
  lastImportedAt: z.number().optional(),
});

const BackupFolderSchema = z.object({
  id: z.string().min(1),
  profileId: z.string().min(1),
  sourceFolderId: z.string().optional(),
  parentId: z.string().nullable(),
  title: z.string(),
  createdAt: z.number(),
});

const BackupBookmarkSchema = z.object({
  id: z.string().min(1),
  profileId: z.string().min(1),
  folderId: z.string().nullable(),
  sourceBookmarkId: z.string().optional(),
  title: z.string(),
  url: z.string().min(1),
  normalizedUrl: z.string().min(1),
  domain: z.string(),
  description: z.string().optional(),
  tags: z.array(z.string()),
  source: z.enum(["chrome", "manual", "json-import"]),
  dateAdded: z.number().optional(),
  updatedAt: z.number(),
  contentHash: z.string().optional(),
});

const BackupCollectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const BackupCollectionItemSchema = z.object({
  collectionId: z.string().min(1),
  bookmarkId: z.string().min(1),
  createdAt: z.number(),
});

const BackupSettingSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
  updatedAt: z.number(),
});

export const LibraryBackupSchema = z.object({
  schemaVersion: z.literal(1),
  app: z.literal("smartmark-ai"),
  exportedAt: z.number(),
  profiles: z.array(BackupProfileSchema),
  folders: z.array(BackupFolderSchema),
  bookmarks: z.array(BackupBookmarkSchema),
  collections: z.array(BackupCollectionSchema),
  collectionItems: z.array(BackupCollectionItemSchema),
  settings: z.array(BackupSettingSchema).optional(),
});

export type LibraryBackup = z.infer<typeof LibraryBackupSchema>;

export type BackupValidationResult =
  | { success: true; data: LibraryBackup }
  | { success: false; error: string };

export function validateLibraryBackup(data: unknown): BackupValidationResult {
  const parsed = LibraryBackupSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join(".") || "backup";
    return {
      success: false,
      error: `Invalid backup file at ${path}: ${issue?.message ?? "Schema validation failed"}`,
    };
  }
  return { success: true, data: parsed.data };
}
