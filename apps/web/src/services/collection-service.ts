import type { Collection } from "@smartmark/shared";
import { db } from "@/database/db";

export async function createCollection(
  name: string,
  description?: string
): Promise<Collection> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Collection name is required.");
  }

  const now = Date.now();
  const collection: Collection = {
    id: crypto.randomUUID(),
    name: trimmed,
    description: description?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  await db.collections.add(collection);
  return collection;
}

export async function updateCollection(
  id: string,
  changes: { name?: string; description?: string }
): Promise<void> {
  const existing = await db.collections.get(id);
  if (!existing) throw new Error("Collection not found.");

  const nextName =
    changes.name !== undefined ? changes.name.trim() : existing.name;
  if (!nextName) throw new Error("Collection name cannot be empty.");

  await db.collections.put({
    ...existing,
    name: nextName,
    description:
      changes.description !== undefined
        ? changes.description.trim() || undefined
        : existing.description,
    updatedAt: Date.now(),
  });
}

export async function deleteCollection(id: string): Promise<void> {
  await db.transaction("rw", db.collections, db.collectionItems, async () => {
    await db.collections.delete(id);
    await db.collectionItems.where("collectionId").equals(id).delete();
  });
}

export async function assignBookmarkToCollection(
  collectionId: string,
  bookmarkId: string
): Promise<void> {
  await db.collectionItems.put({
    collectionId,
    bookmarkId,
    createdAt: Date.now(),
  });
}

export async function removeBookmarkFromCollection(
  collectionId: string,
  bookmarkId: string
): Promise<void> {
  await db.collectionItems.delete([collectionId, bookmarkId]);
}
