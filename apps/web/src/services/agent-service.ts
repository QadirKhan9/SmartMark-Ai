import {
  getAgentSettings,
  type AgentSettings,
} from "@/services/settings-service";
import {
  hybridSearchBookmarks,
  type SearchFilters,
  type SearchHit,
  type SearchResponse,
} from "@/services/search-service";
import {
  createWebSearchProvider,
  type SearchResult,
} from "@/services/web-search-provider";

export type AgentRoute =
  | "local-hit"
  | "web-fallback"
  | "web-unavailable"
  | "fallback-disabled";

export interface AgentSearchOutcome {
  query: string;
  route: AgentRoute;
  threshold: number;
  localResponse: SearchResponse;
  strongLocalHits: SearchHit[];
  webResults: SearchResult[];
  webProviderName?: string;
  webError?: string;
  sentExternally: boolean;
  settings: AgentSettings;
}

export function preprocessQuery(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

export async function runBookmarkFirstAgent(
  rawQuery: string,
  filters?: SearchFilters
): Promise<AgentSearchOutcome> {
  const query = preprocessQuery(rawQuery);
  const settings = await getAgentSettings();

  // Step 1: Always search local bookmark library first (FR-045)
  const localResponse = await hybridSearchBookmarks(query, filters);
  const strongLocalHits = localResponse.hits.filter(
    (hit) => hit.score >= settings.relevanceThreshold
  );

  // Step 2: If sufficiently relevant local results exist, return without web fallback
  if (strongLocalHits.length > 0) {
    return {
      query,
      route: "local-hit",
      threshold: settings.relevanceThreshold,
      localResponse,
      strongLocalHits,
      webResults: [],
      sentExternally: false,
      settings,
    };
  }

  // Step 3: Local results were absent or below threshold
  if (!settings.webFallbackEnabled) {
    return {
      query,
      route: "fallback-disabled",
      threshold: settings.relevanceThreshold,
      localResponse,
      strongLocalHits: [],
      webResults: [],
      sentExternally: false,
      settings,
    };
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      query,
      route: "web-unavailable",
      threshold: settings.relevanceThreshold,
      localResponse,
      strongLocalHits: [],
      webResults: [],
      webError: "Browser is offline. Web fallback is unavailable.",
      sentExternally: false,
      settings,
    };
  }

  let provider;
  try {
    provider = createWebSearchProvider(settings);
  } catch (err) {
    return {
      query,
      route: "web-unavailable",
      threshold: settings.relevanceThreshold,
      localResponse,
      strongLocalHits: [],
      webResults: [],
      webError:
        err instanceof Error ? err.message : "Web search provider unavailable.",
      sentExternally: false,
      settings,
    };
  }

  if (!provider) {
    return {
      query,
      route: "web-unavailable",
      threshold: settings.relevanceThreshold,
      localResponse,
      strongLocalHits: [],
      webResults: [],
      sentExternally: false,
      settings,
    };
  }

  try {
    const webResults = await provider.search(query);
    return {
      query,
      route: "web-fallback",
      threshold: settings.relevanceThreshold,
      localResponse,
      strongLocalHits: [],
      webResults,
      webProviderName: provider.name,
      sentExternally: true,
      settings,
    };
  } catch (err) {
    return {
      query,
      route: "web-unavailable",
      threshold: settings.relevanceThreshold,
      localResponse,
      strongLocalHits: [],
      webResults: [],
      webProviderName: provider.name,
      webError:
        err instanceof Error ? err.message : "External web search failed.",
      sentExternally: true,
      settings,
    };
  }
}
