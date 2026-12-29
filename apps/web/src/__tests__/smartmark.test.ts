import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, clearAllLocalData } from "@/database/db";
import { isSafeHttpUrl, validateAndNormalizeUrl } from "@/lib/url";
import { createBookmark, deleteBookmark, updateBookmark } from "@/services/bookmark-service";
import { importBookmarkPayload } from "@/services/import-service";
import {
  createLibraryBackup,
  parseAndValidateBackup,
  restoreLibraryBackup,
} from "@/services/backup-service";
import { cosineSimilarity, hybridSearchBookmarks } from "@/services/search-service";
import { saveAgentSettings } from "@/services/settings-service";
import { runBookmarkFirstAgent } from "@/services/agent-service";

describe("URL validation and normalization", () => {
  it("normalizes https URLs and preserves query params", () => {
    const res = validateAndNormalizeUrl("https://WWW.Example.COM/watch?v=abc123");
    expect(res.valid).toBe(true);
    expect(res.domain).toBe("example.com");
    expect(res.normalizedUrl).toBe("https://www.example.com/watch?v=abc123");
  });

  it("rejects unsafe schemes such as javascript: and data:", () => {
    expect(validateAndNormalizeUrl("javascript:alert(1)").valid).toBe(false);
    expect(validateAndNormalizeUrl("data:text/html,hi").valid).toBe(false);
    expect(isSafeHttpUrl("javascript:void(0)")).toBe(false);
    expect(isSafeHttpUrl("https://dexie.org")).toBe(true);
  });
});

describe("Bookmark CRUD & IndexedDB persistence", () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it("creates, updates, and deletes bookmarks locally", async () => {
    const created = await createBookmark({
      title: "Dexie Docs",
      url: "https://dexie.org/docs",
      tags: ["indexeddb", "IndexedDB", "docs"],
    });

    expect(created.tags).toEqual(["indexeddb", "docs"]);
    expect(await db.bookmarks.count()).toBe(1);

    const updated = await updateBookmark(created.id, {
      title: "Dexie.js Documentation",
    });
    expect(updated.title).toBe("Dexie.js Documentation");

    await deleteBookmark(created.id);
    expect(await db.bookmarks.count()).toBe(0);
  });
});

describe("Multi-profile import, folder hierarchy, and idempotency", () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it("imports nested folders, skips unsafe URLs, and avoids duplicates on re-import", async () => {
    const payload = {
      schemaVersion: 1 as const,
      profile: {
        id: "chrome-profile-a",
        name: "Work Chrome",
        source: "chrome-extension" as const,
      },
      exportedAt: Date.now(),
      folders: [
        { sourceId: "f1", parentSourceId: null, title: "Engineering" },
        { sourceId: "f2", parentSourceId: "f1", title: "AI" },
      ],
      bookmarks: [
        {
          sourceId: "b1",
          parentSourceId: "f2",
          title: "DeepSeek Viral Shorts Guide",
          url: "https://example.com/shorts-ai",
        },
        {
          sourceId: "b2",
          parentSourceId: "missing-folder",
          title: "Orphaned Bookmark",
          url: "https://example.com/orphan",
        },
        {
          sourceId: "b3",
          parentSourceId: "f1",
          title: "Unsafe",
          url: "javascript:alert(1)",
        },
      ],
    };

    const first = await importBookmarkPayload(payload);
    expect(first.importedFolders).toBe(2);
    expect(first.importedBookmarks).toBe(2);
    expect(first.errorCount).toBe(2); // missing-folder warning + unsafe URL

    // Re-importing same payload must be idempotent
    const second = await importBookmarkPayload(payload);
    expect(second.importedBookmarks).toBe(0);
    expect(second.skippedBookmarks).toBe(2);
    expect(await db.bookmarks.count()).toBe(2);
  });

  it("preserves the same URL across two different profiles", async () => {
    await importBookmarkPayload({
      schemaVersion: 1,
      profile: { id: "p-a", name: "Profile A", source: "chrome-extension" },
      exportedAt: Date.now(),
      folders: [],
      bookmarks: [
        {
          sourceId: "b1",
          parentSourceId: null,
          title: "Shared Resource",
          url: "https://shared.example.com/guide",
        },
      ],
    });

    await importBookmarkPayload({
      schemaVersion: 1,
      profile: { id: "p-b", name: "Profile B", source: "json-import" },
      exportedAt: Date.now(),
      folders: [],
      bookmarks: [
        {
          sourceId: "b1",
          parentSourceId: null,
          title: "Shared Resource",
          url: "https://shared.example.com/guide",
        },
      ],
    });

    const all = await db.bookmarks.toArray();
    expect(all.length).toBe(2);
    expect(all.map((b) => b.profileId).sort()).toEqual(["p-a", "p-b"]);
  });
});

describe("Backup validation and restore", () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it("rejects malformed backup files and restores valid ones", async () => {
    expect(() => parseAndValidateBackup({ schemaVersion: 99 })).toThrow();

    await createBookmark({
      title: "Saved Item",
      url: "https://saved.example.com",
    });

    const backup = await createLibraryBackup();
    await clearAllLocalData();
    expect(await db.bookmarks.count()).toBe(0);

    const validated = parseAndValidateBackup(backup);
    const res = await restoreLibraryBackup(validated, "merge");
    expect(res.bookmarks).toBe(1);
    expect(await db.bookmarks.count()).toBe(1);
  });
});

describe("Search ranking and bookmark-first agent routing", () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it("computes cosine similarity accurately", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  it("returns local hits without calling external web fallback", async () => {
    await createBookmark({
      title: "How I Make Viral Shorts with DeepSeek AI",
      url: "https://video.example.com/viral-shorts",
      tags: ["ai", "video", "shorts"],
    });

    await saveAgentSettings({
      webFallbackEnabled: true,
      relevanceThreshold: 0.3,
      webProvider: "duckduckgo",
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const outcome = await runBookmarkFirstAgent("viral shorts with AI");

    expect(outcome.route).toBe("local-hit");
    expect(outcome.strongLocalHits.length).toBeGreaterThan(0);
    expect(outcome.sentExternally).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("respects disabled web fallback when local matches are absent", async () => {
    await saveAgentSettings({
      webFallbackEnabled: false,
      relevanceThreshold: 0.35,
    });

    const local = await hybridSearchBookmarks("nonexistent quantum topic");
    expect(local.hits.length).toBe(0);

    const outcome = await runBookmarkFirstAgent("nonexistent quantum topic");
    expect(outcome.route).toBe("fallback-disabled");
    expect(outcome.sentExternally).toBe(false);
  });
});
