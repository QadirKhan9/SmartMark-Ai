import {
  validateImportPayload,
  type BookmarkImportPayload,
} from "@smartmark/shared";
import { extractBookmarkTree } from "../services/bookmarks";
import { getOrCreateProfileIdentity } from "../services/profile";

export async function buildValidatedPayload(
  source: "chrome-extension" | "json-import"
): Promise<BookmarkImportPayload> {
  const [profile, tree] = await Promise.all([
    getOrCreateProfileIdentity(),
    extractBookmarkTree(),
  ]);

  const raw: BookmarkImportPayload = {
    schemaVersion: 1,
    profile: {
      id: profile.id,
      name: profile.name,
      source,
    },
    exportedAt: Date.now(),
    folders: tree.folders,
    bookmarks: tree.bookmarks,
  };

  const validated = validateImportPayload(raw);
  if (!validated.success) {
    throw new Error(validated.error);
  }

  return validated.data;
}
