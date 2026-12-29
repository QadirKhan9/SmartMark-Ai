import type { Bookmark, Profile } from "@smartmark/shared";
import { db, DEFAULT_LOCAL_PROFILE_ID, ensureDefaultProfile } from "@/database/db";
import { validateAndNormalizeUrl } from "@/lib/url";

export interface CreateBookmarkInput {
  title: string;
  url: string;
  description?: string;
  tags?: string[];
  profileId?: string;
  folderId?: string | null;
}

export interface UpdateBookmarkInput {
  title?: string;
  url?: string;
  description?: string;
  tags?: string[];
}

export interface DashboardStats {
  totalBookmarks: number;
  totalProfiles: number;
  totalFolders: number;
  totalCollections: number;
}

function normalizeTags(tags?: string[]): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

export async function createBookmark(input: CreateBookmarkInput): Promise<Bookmark> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Title is required.");
  }

  const parsedUrl = validateAndNormalizeUrl(input.url);
  if (!parsedUrl.valid) {
    throw new Error(parsedUrl.error ?? "Invalid URL.");
  }

  await ensureDefaultProfile();

  const now = Date.now();
  const bookmark: Bookmark = {
    id: crypto.randomUUID(),
    profileId: input.profileId ?? DEFAULT_LOCAL_PROFILE_ID,
    folderId: input.folderId ?? null,
    title,
    url: parsedUrl.url,
    normalizedUrl: parsedUrl.normalizedUrl,
    domain: parsedUrl.domain,
    description: input.description?.trim() || undefined,
    tags: normalizeTags(input.tags),
    source: "manual",
    dateAdded: now,
    updatedAt: now,
  };

  await db.bookmarks.add(bookmark);
  return bookmark;
}

export async function listBookmarks(): Promise<Bookmark[]> {
  return db.bookmarks.orderBy("updatedAt").reverse().toArray();
}

export async function updateBookmark(
  id: string,
  changes: UpdateBookmarkInput
): Promise<Bookmark> {
  const existing = await db.bookmarks.get(id);
  if (!existing) {
    throw new Error("Bookmark not found.");
  }

  const nextTitle = changes.title !== undefined ? changes.title.trim() : existing.title;
  if (!nextTitle) {
    throw new Error("Title cannot be empty.");
  }

  let nextUrl = existing.url;
  let nextNormalizedUrl = existing.normalizedUrl;
  let nextDomain = existing.domain;

  if (changes.url !== undefined) {
    const parsedUrl = validateAndNormalizeUrl(changes.url);
    if (!parsedUrl.valid) {
      throw new Error(parsedUrl.error ?? "Invalid URL.");
    }
    nextUrl = parsedUrl.url;
    nextNormalizedUrl = parsedUrl.normalizedUrl;
    nextDomain = parsedUrl.domain;
  }

  const updated: Bookmark = {
    ...existing,
    title: nextTitle,
    url: nextUrl,
    normalizedUrl: nextNormalizedUrl,
    domain: nextDomain,
    description:
      changes.description !== undefined
        ? changes.description.trim() || undefined
        : existing.description,
    tags: changes.tags !== undefined ? normalizeTags(changes.tags) : existing.tags,
    updatedAt: Date.now(),
  };

  await db.bookmarks.put(updated);
  return updated;
}

export async function deleteBookmark(id: string): Promise<void> {
  await db.transaction("rw", db.bookmarks, db.embeddings, db.collectionItems, async () => {
    await db.bookmarks.delete(id);
    await db.embeddings.where("bookmarkId").equals(id).delete();
    await db.collectionItems.where("bookmarkId").equals(id).delete();
  });
}

export async function listProfiles(): Promise<Profile[]> {
  await ensureDefaultProfile();
  return db.profiles.orderBy("createdAt").toArray();
}

export async function getDashboardStats(): Promise<DashboardStats> {
  await ensureDefaultProfile();
  const [totalBookmarks, totalProfiles, totalFolders, totalCollections] =
    await Promise.all([
      db.bookmarks.count(),
      db.profiles.count(),
      db.folders.count(),
      db.collections.count(),
    ]);

  return {
    totalBookmarks,
    totalProfiles,
    totalFolders,
    totalCollections,
  };
}
