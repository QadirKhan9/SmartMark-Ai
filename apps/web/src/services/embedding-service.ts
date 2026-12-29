import type { Bookmark, EmbeddingRecord, Folder } from "@smartmark/shared";
import { db } from "@/database/db";

export const DEFAULT_EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";

export type ModelStatus = "idle" | "loading" | "ready" | "error";

export interface IndexingProgress {
  processed: number;
  total: number;
  message: string;
}

export function hashText(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function buildFolderPathMap(folders: Folder[]): Map<string, string> {
  const byId = new Map<string, Folder>();
  for (const f of folders) {
    byId.set(f.id, f);
  }

  const cache = new Map<string, string>();
  function getPath(folderId: string): string {
    if (cache.has(folderId)) return cache.get(folderId)!;
    const parts: string[] = [];
    let current: Folder | undefined = byId.get(folderId);
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      parts.unshift(current.title);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    const full = parts.join(" / ");
    cache.set(folderId, full);
    return full;
  }

  for (const f of folders) {
    getPath(f.id);
  }
  return cache;
}

export function buildBookmarkIndexText(
  bookmark: Bookmark,
  folderPath?: string
): string {
  const parts = [
    bookmark.title,
    bookmark.description ?? "",
    bookmark.domain,
    folderPath ?? "",
    bookmark.tags.join(", "),
  ]
    .map((p) => p.trim())
    .filter(Boolean);

  return parts.join(" | ");
}

type PendingRequest = {
  resolve: (vectors: number[][]) => void;
  reject: (err: Error) => void;
};

class EmbeddingWorkerClient {
  private worker: Worker | null = null;
  private pending = new Map<string, PendingRequest>();
  private statusListeners = new Set<(status: ModelStatus, error?: string) => void>();
  public status: ModelStatus = "idle";
  public lastError: string | undefined;

  private ensureWorker(): Worker {
    if (typeof window === "undefined") {
      throw new Error("Embeddings can only run in the browser.");
    }
    if (!this.worker) {
      this.worker = new Worker(
        new URL("../workers/embedding.worker.ts", import.meta.url),
        { type: "module" }
      );
      this.worker.addEventListener("message", (event: MessageEvent) => {
        const msg = event.data as {
          type?: string;
          status?: ModelStatus;
          error?: string;
          id?: string;
          ok?: boolean;
          vectors?: number[][];
        };

        if (msg.type === "model-status" && msg.status) {
          this.status = msg.status;
          this.lastError = msg.error;
          for (const listener of this.statusListeners) {
            listener(msg.status, msg.error);
          }
          return;
        }

        if (msg.id && this.pending.has(msg.id)) {
          const req = this.pending.get(msg.id)!;
          this.pending.delete(msg.id);
          if (msg.ok) {
            req.resolve(msg.vectors ?? []);
          } else {
            req.reject(new Error(msg.error ?? "Embedding worker failed."));
          }
        }
      });
    }
    return this.worker;
  }

  onStatusChange(
    listener: (status: ModelStatus, error?: string) => void
  ): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  async embedTexts(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const worker = this.ensureWorker();
    const id = crypto.randomUUID();

    return new Promise<number[][]>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, type: "embed", texts });
    });
  }

  async embedQuery(query: string): Promise<number[]> {
    const [vector] = await this.embedTexts([query]);
    if (!vector) {
      throw new Error("Failed to generate query embedding.");
    }
    return vector;
  }
}

export const embeddingClient = new EmbeddingWorkerClient();

export async function indexLibraryEmbeddings(
  onProgress?: (progress: IndexingProgress) => void
): Promise<{ indexed: number; skipped: number }> {
  const [bookmarks, folders, existingEmbeddings] = await Promise.all([
    db.bookmarks.toArray(),
    db.folders.toArray(),
    db.embeddings.where("modelId").equals(DEFAULT_EMBEDDING_MODEL).toArray(),
  ]);

  const folderPaths = buildFolderPathMap(folders);
  const existingByBookmark = new Map<string, EmbeddingRecord>();
  for (const emb of existingEmbeddings) {
    existingByBookmark.set(emb.bookmarkId, emb);
  }

  const toEmbed: { bookmark: Bookmark; text: string; textHash: string }[] = [];
  let skipped = 0;

  for (const b of bookmarks) {
    const folderPath = b.folderId ? folderPaths.get(b.folderId) : undefined;
    const text = buildBookmarkIndexText(b, folderPath);
    const textHash = hashText(text);
    const existing = existingByBookmark.get(b.id);

    if (existing && existing.textHash === textHash) {
      skipped++;
    } else {
      toEmbed.push({ bookmark: b, text, textHash });
    }
  }

  if (toEmbed.length === 0) {
    onProgress?.({
      processed: 0,
      total: 0,
      message: "All bookmarks are already indexed.",
    });
    return { indexed: 0, skipped };
  }

  const BATCH_SIZE = 16;
  let processed = 0;

  for (let i = 0; i < toEmbed.length; i += BATCH_SIZE) {
    const batch = toEmbed.slice(i, i + BATCH_SIZE);
    onProgress?.({
      processed,
      total: toEmbed.length,
      message: `Generating local embeddings (${processed}/${toEmbed.length})...`,
    });

    const vectors = await embeddingClient.embedTexts(batch.map((item) => item.text));
    const now = Date.now();

    const records: EmbeddingRecord[] = batch.map((item, idx) => ({
      id: existingByBookmark.get(item.bookmark.id)?.id ?? crypto.randomUUID(),
      bookmarkId: item.bookmark.id,
      modelId: DEFAULT_EMBEDDING_MODEL,
      textHash: item.textHash,
      vector: vectors[idx] ?? [],
      createdAt: now,
    }));

    await db.embeddings.bulkPut(records);
    processed += batch.length;
  }

  onProgress?.({
    processed: toEmbed.length,
    total: toEmbed.length,
    message: `Indexed ${toEmbed.length} bookmark${toEmbed.length === 1 ? "" : "s"}.`,
  });

  return { indexed: toEmbed.length, skipped };
}
