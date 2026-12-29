import { z } from "zod";

export const ImportProfileSchema = z.object({
  id: z.string().min(1, "Profile ID is required"),
  name: z.string().min(1, "Profile name is required").max(120),
  source: z.enum(["chrome-extension", "json-import"]),
});

export const ImportFolderSchema = z.object({
  sourceId: z.string().min(1),
  parentSourceId: z.string().nullable(),
  title: z.string(),
});

export const ImportBookmarkSchema = z.object({
  sourceId: z.string().min(1),
  parentSourceId: z.string().nullable(),
  title: z.string(),
  url: z.string().min(1),
  dateAdded: z.number().optional(),
});

export const BookmarkImportPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  profile: ImportProfileSchema,
  exportedAt: z.number(),
  folders: z.array(ImportFolderSchema),
  bookmarks: z.array(ImportBookmarkSchema),
});

export type BookmarkImportPayload = z.infer<typeof BookmarkImportPayloadSchema>;
export type ImportFolder = z.infer<typeof ImportFolderSchema>;
export type ImportBookmark = z.infer<typeof ImportBookmarkSchema>;

export type ImportValidationResult =
  | { success: true; data: BookmarkImportPayload }
  | { success: false; error: string };

export function validateImportPayload(data: unknown): ImportValidationResult {
  const parsed = BookmarkImportPayloadSchema.safeParse(data);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path.join(".") || "payload";
    return {
      success: false,
      error: `Invalid import format at ${path}: ${firstIssue?.message ?? "Schema validation failed"}`,
    };
  }
  return { success: true, data: parsed.data };
}
