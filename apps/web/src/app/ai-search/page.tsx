"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  AlertCircle,
  Bookmark as BookmarkIcon,
  Cpu,
  ExternalLink,
  Folder as FolderIcon,
  Globe,
  Search,
  Settings as SettingsIcon,
  Sparkles,
} from "lucide-react";
import { db } from "@/database/db";
import {
  DEFAULT_EMBEDDING_MODEL,
  embeddingClient,
  indexLibraryEmbeddings,
  type IndexingProgress,
  type ModelStatus,
} from "@/services/embedding-service";
import {
  runBookmarkFirstAgent,
  type AgentSearchOutcome,
} from "@/services/agent-service";
import { isSafeHttpUrl } from "@/lib/url";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FadeIn } from "@/components/ui/motion-primitives";

export default function AiSearchPage() {
  const [query, setQuery] = React.useState("");
  const [profileId, setProfileId] = React.useState("all");
  const [folderId, setFolderId] = React.useState("all");

  const [modelStatus, setModelStatus] = React.useState<ModelStatus>(
    embeddingClient.status
  );
  const [indexing, setIndexing] = React.useState(false);
  const [indexProgress, setIndexProgress] =
    React.useState<IndexingProgress | null>(null);
  const [indexError, setIndexError] = React.useState<string | null>(null);

  const [searching, setSearching] = React.useState(false);
  const [outcome, setOutcome] = React.useState<AgentSearchOutcome | null>(null);

  React.useEffect(() => {
    return embeddingClient.onStatusChange((status) => {
      setModelStatus(status);
    });
  }, []);

  const profiles = useLiveQuery(() => db.profiles.toArray(), []);
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const counts = useLiveQuery(async () => {
    const [totalBookmarks, indexedCount] = await Promise.all([
      db.bookmarks.count(),
      db.embeddings.where("modelId").equals(DEFAULT_EMBEDDING_MODEL).count(),
    ]);
    return { totalBookmarks, indexedCount };
  }, []);

  const filteredFolders = React.useMemo(() => {
    const list = folders ?? [];
    if (profileId === "all") return list;
    return list.filter((f) => f.profileId === profileId);
  }, [folders, profileId]);

  async function handleIndexLibrary() {
    setIndexError(null);
    setIndexing(true);
    try {
      await indexLibraryEmbeddings(setIndexProgress);
    } catch (err) {
      setIndexError(
        err instanceof Error
          ? err.message
          : "Failed to download or run local embedding model."
      );
    } finally {
      setIndexing(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await runBookmarkFirstAgent(query, {
        profileId,
        folderId,
      });
      setOutcome(res);
    } finally {
      setSearching(false);
    }
  }

  const pct =
    indexProgress && indexProgress.total > 0
      ? Math.round((indexProgress.processed / indexProgress.total) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <FadeIn>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">AI Search</h1>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Bookmark-first hybrid search with configurable external web
              fallback.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5">
              <Cpu className="h-3.5 w-3.5" />
              {DEFAULT_EMBEDDING_MODEL} ({modelStatus})
            </Badge>
            <Link
              href="/settings"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] px-2.5 text-xs hover:bg-[var(--accent)]"
            >
              <SettingsIcon className="h-3 w-3" />
              Agent Settings
            </Link>
          </div>
        </div>
      </FadeIn>

      {/* Local Embedding Index Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Local Semantic Index</CardTitle>
            <CardDescription>
              {counts?.indexedCount ?? 0} of {counts?.totalBookmarks ?? 0}{" "}
              bookmarks indexed locally in IndexedDB (Web Worker).
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleIndexLibrary}
            disabled={indexing || (counts?.totalBookmarks ?? 0) === 0}
          >
            <Sparkles className="h-4 w-4" />
            {indexing ? "Indexing..." : "Index Library"}
          </Button>
        </CardHeader>

        {(indexProgress || indexError) && (
          <CardContent className="space-y-3">
            {indexError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-[var(--destructive)]/40 bg-[var(--destructive)]/10 p-3 text-xs text-[var(--destructive)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {indexError} Keyword search remains available offline.
                </span>
              </div>
            )}
            {indexProgress && !indexError && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[var(--muted-foreground)]">
                  <span>{indexProgress.message}</span>
                  {indexProgress.total > 0 && <span>{pct}%</span>}
                </div>
                {indexProgress.total > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                    <div
                      className="h-full bg-[var(--primary)] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Describe what you remember (e.g. "how to create viral short videos with AI")...'
              className="h-10 pl-9"
              aria-label="Natural language bookmark search"
            />
          </div>
          <Button type="submit" className="h-10 px-6" disabled={searching}>
            {searching ? "Searching..." : "Search"}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by profile"
            value={profileId}
            onChange={(e) => {
              setProfileId(e.target.value);
              setFolderId("all");
            }}
            className="h-8 rounded-md border border-[var(--input)] bg-[var(--background)] px-2.5 text-xs"
          >
            <option value="all">All Profiles</option>
            {(profiles ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by folder"
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="h-8 rounded-md border border-[var(--input)] bg-[var(--background)] px-2.5 text-xs"
          >
            <option value="all">All Folders</option>
            {filteredFolders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>
        </div>
      </form>

      {/* Outcome */}
      {outcome && (
        <div className="space-y-8">
          {outcome.localResponse.semanticWarning && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{outcome.localResponse.semanticWarning}</span>
            </div>
          )}

          {/* Section 1: Saved Bookmarks */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookmarkIcon className="h-4 w-4" />
                <h2 className="text-base font-semibold">Saved Bookmarks</h2>
                <Badge variant="secondary">
                  {outcome.localResponse.hits.length}
                </Badge>
              </div>
              <span className="text-xs text-[var(--muted-foreground)]">
                Threshold: {Math.round(outcome.threshold * 100)}% ·{" "}
                {outcome.localResponse.usedSemantic
                  ? "Hybrid semantic + keyword"
                  : "Keyword-only"}{" "}
                · {outcome.localResponse.latencyMs} ms
              </span>
            </div>

            {outcome.localResponse.hits.length > 0 ? (
              <div className="space-y-3">
                {outcome.localResponse.hits.map((hit) => {
                  const safeUrl = isSafeHttpUrl(hit.bookmark.url);
                  const meetsThreshold = hit.score >= outcome.threshold;
                  return (
                    <Card key={hit.bookmark.id} className="p-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                            {safeUrl ? (
                              <a
                                href={hit.bookmark.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 font-medium hover:underline"
                              >
                                <span className="truncate">
                                  {hit.bookmark.title}
                                </span>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                              </a>
                            ) : (
                              <span className="font-medium">
                                {hit.bookmark.title}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pl-6 text-xs text-[var(--muted-foreground)]">
                            <span>{hit.bookmark.domain}</span>
                            <span>·</span>
                            <span>{hit.profileName}</span>
                            {hit.folderPath && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <FolderIcon className="h-3 w-3" />
                                  {hit.folderPath}
                                </span>
                              </>
                            )}
                          </div>

                          {hit.bookmark.description && (
                            <p className="pl-6 text-sm text-[var(--muted-foreground)]">
                              {hit.bookmark.description}
                            </p>
                          )}

                          {hit.matchReasons.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pl-6 pt-1">
                              {hit.matchReasons.map((reason) => (
                                <Badge
                                  key={reason}
                                  variant="secondary"
                                  className="text-[11px]"
                                >
                                  {reason}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>

                        <Badge
                          variant={meetsThreshold ? "default" : "outline"}
                          className="w-fit shrink-0"
                        >
                          {Math.round(hit.score * 100)}% match
                        </Badge>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="py-6 text-sm text-[var(--muted-foreground)]">
                  No saved bookmarks met the relevance criteria for &ldquo;
                  {outcome.query}&rdquo;.
                </CardContent>
              </Card>
            )}
          </section>

          {/* Section 2: External Web Fallback (strictly separated) */}
          {outcome.route !== "local-hit" && (
            <section className="space-y-3 border-t border-[var(--border)] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[var(--muted-foreground)]" />
                  <h2 className="text-base font-semibold">
                    External Web Results
                  </h2>
                  <Badge variant="outline">Not saved in library</Badge>
                </div>
                {outcome.sentExternally && outcome.webProviderName && (
                  <span className="text-xs text-[var(--muted-foreground)]">
                    Query sent to {outcome.webProviderName}
                  </span>
                )}
              </div>

              {outcome.route === "fallback-disabled" && (
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm text-[var(--muted-foreground)]">
                    <span>
                      Web fallback is disabled in Settings. No external query was
                      sent.
                    </span>
                    <a
                      href={`https://duckduckgo.com/?q=${encodeURIComponent(outcome.query)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--foreground)] underline"
                    >
                      Search DuckDuckGo manually
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </CardContent>
                </Card>
              )}

              {outcome.webError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[var(--destructive)]/40 bg-[var(--destructive)]/10 p-3 text-xs text-[var(--destructive)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{outcome.webError}</span>
                </div>
              )}

              {outcome.webResults.length > 0 ? (
                <div className="space-y-3">
                  {outcome.webResults.map((res) => (
                    <Card key={res.url} className="border-dashed p-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium hover:underline"
                          >
                            <span className="truncate">{res.title}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                          </a>
                          <p className="truncate text-xs text-[var(--muted-foreground)]">
                            {res.url}
                          </p>
                          {res.snippet && (
                            <p className="text-sm text-[var(--muted-foreground)]">
                              {res.snippet}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className="w-fit shrink-0">
                          Web result --- not saved
                        </Badge>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                outcome.route !== "fallback-disabled" && (
                  <Card>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm text-[var(--muted-foreground)]">
                      <span>
                        No direct instant results returned from the web
                        provider.
                      </span>
                      <a
                        href={`https://duckduckgo.com/?q=${encodeURIComponent(outcome.query)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--foreground)] underline"
                      >
                        Open search in DuckDuckGo
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </CardContent>
                  </Card>
                )
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
