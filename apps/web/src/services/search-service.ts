import type { Bookmark } from "@smartmark/shared";
import { db } from "@/database/db";
import {
  buildFolderPathMap,
  DEFAULT_EMBEDDING_MODEL,
  embeddingClient,
} from "@/services/embedding-service";

export interface SearchFilters {
  profileId?: string;
  folderId?: string;
  tag?: string;
}

export interface SearchHit {
  bookmark: Bookmark;
  profileName: string;
  folderPath: string | null;
  score: number;
  semanticSimilarity: number;
  keywordRelevance: number;
  metadataRelevance: number;
  matchReasons: string[];
}

export interface SearchResponse {
  hits: SearchHit[];
  usedSemantic: boolean;
  semanticWarning?: string;
  latencyMs: number;
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "how",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "the",
  "to",
  "using",
  "with",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s.-]+/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export async function hybridSearchBookmarks(
  rawQuery: string,
  filters?: SearchFilters
): Promise<SearchResponse> {
  const start = performance.now();
  const query = rawQuery.trim();
  if (!query) {
    return { hits: [], usedSemantic: false, latencyMs: 0 };
  }

  const [bookmarks, folders, profiles, embeddings] = await Promise.all([
    db.bookmarks.toArray(),
    db.folders.toArray(),
    db.profiles.toArray(),
    db.embeddings.where("modelId").equals(DEFAULT_EMBEDDING_MODEL).toArray(),
  ]);

  const profileNames = new Map<string, string>();
  for (const p of profiles) {
    profileNames.set(p.id, p.name);
  }

  const folderPaths = buildFolderPathMap(folders);
  const embeddingByBookmark = new Map<string, number[]>();
  for (const emb of embeddings) {
    embeddingByBookmark.set(emb.bookmarkId, emb.vector);
  }

  // Filter candidates first
  const candidates = bookmarks.filter((b) => {
    if (filters?.profileId && filters.profileId !== "all" && b.profileId !== filters.profileId) {
      return false;
    }
    if (filters?.folderId && filters.folderId !== "all" && b.folderId !== filters.folderId) {
      return false;
    }
    if (
      filters?.tag &&
      !b.tags.some((t) => t.toLowerCase() === filters.tag!.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  // Attempt local semantic query embedding; gracefully degrade to keyword-only if unavailable
  let queryVector: number[] | null = null;
  let semanticWarning: string | undefined;

  if (embeddingByBookmark.size > 0) {
    try {
      queryVector = await embeddingClient.embedQuery(query);
    } catch (err) {
      semanticWarning =
        err instanceof Error
          ? `Semantic model unavailable (${err.message}). Showing keyword matches.`
          : "Semantic model unavailable. Showing keyword matches.";
    }
  } else {
    semanticWarning =
      "Library embeddings not generated yet. Showing keyword matches—click 'Index Library' to enable semantic search.";
  }

  const queryLower = query.toLowerCase();
  const queryTokens = tokenize(query);

  const hits: SearchHit[] = [];

  for (const b of candidates) {
    const folderPath = b.folderId ? folderPaths.get(b.folderId) ?? null : null;
    const titleLower = b.title.toLowerCase();
    const descLower = (b.description ?? "").toLowerCase();
    const domainLower = b.domain.toLowerCase();
    const tagsLower = b.tags.map((t) => t.toLowerCase());
    const folderLower = (folderPath ?? "").toLowerCase();

    const matchedTokens: string[] = [];
    for (const token of queryTokens) {
      if (
        titleLower.includes(token) ||
        descLower.includes(token) ||
        domainLower.includes(token) ||
        folderLower.includes(token) ||
        tagsLower.some((t) => t.includes(token))
      ) {
        matchedTokens.push(token);
      }
    }

    const tokenRatio =
      queryTokens.length > 0 ? matchedTokens.length / queryTokens.length : 0;
    const exactPhraseBonus = titleLower.includes(queryLower) ? 0.35 : 0;
    const keywordRelevance = Math.min(1, tokenRatio * 0.85 + exactPhraseBonus);

    const tagHit = queryTokens.some((t) => tagsLower.some((tag) => tag.includes(t)));
    const domainHit = queryTokens.some((t) => domainLower.includes(t));
    const metadataRelevance = Math.min(
      1,
      (tagHit ? 0.6 : 0) + (domainHit ? 0.4 : 0)
    );

    let semanticSimilarity = 0;
    const vec = embeddingByBookmark.get(b.id);
    if (queryVector && vec && vec.length > 0) {
      // Clamp cosine similarity to [0, 1] for hybrid combination
      semanticSimilarity = Math.max(0, Math.min(1, cosineSimilarity(queryVector, vec)));
    }

    const score = queryVector
      ? 0.65 * semanticSimilarity + 0.25 * keywordRelevance + 0.1 * metadataRelevance
      : 0.75 * keywordRelevance + 0.25 * metadataRelevance;

    // Keep candidates with meaningful keyword/metadata match or semantic similarity
    if (score < 0.12 && matchedTokens.length === 0) {
      continue;
    }

    const matchReasons: string[] = [];
    if (queryVector && semanticSimilarity >= 0.25) {
      matchReasons.push(
        `Semantic match: ${Math.round(semanticSimilarity * 100)}%`
      );
    }
    if (matchedTokens.length > 0) {
      matchReasons.push(`Keywords: ${matchedTokens.slice(0, 4).join(", ")}`);
    }
    if (tagHit) {
      matchReasons.push("Tag match");
    }
    if (domainHit) {
      matchReasons.push(`Domain: ${b.domain}`);
    }

    hits.push({
      bookmark: b,
      profileName: profileNames.get(b.profileId) ?? "Local Library",
      folderPath,
      score,
      semanticSimilarity,
      keywordRelevance,
      metadataRelevance,
      matchReasons,
    });
  }

  hits.sort((a, b) => b.score - a.score);

  return {
    hits: hits.slice(0, 50),
    usedSemantic: Boolean(queryVector),
    semanticWarning,
    latencyMs: Math.round(performance.now() - start),
  };
}
