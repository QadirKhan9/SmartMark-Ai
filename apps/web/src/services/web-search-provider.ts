import { isSafeHttpUrl } from "@/lib/url";
import type { AgentSettings } from "@/services/settings-service";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

export interface SearchProvider {
  name: string;
  search(query: string): Promise<SearchResult[]>;
}

class DuckDuckGoInstantProvider implements SearchProvider {
  name = "DuckDuckGo Instant Answer";

  async search(query: string): Promise<SearchResult[]> {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`DuckDuckGo API returned status ${res.status}`);
    }

    const data = (await res.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      RelatedTopics?: Array<{
        Text?: string;
        FirstURL?: string;
      }>;
    };

    const results: SearchResult[] = [];

    if (data.AbstractURL && isSafeHttpUrl(data.AbstractURL)) {
      results.push({
        title: data.Heading || query,
        url: data.AbstractURL,
        snippet: data.AbstractText || "Instant answer result",
        source: "DuckDuckGo",
      });
    }

    for (const topic of data.RelatedTopics ?? []) {
      if (results.length >= 6) break;
      if (topic.FirstURL && topic.Text && isSafeHttpUrl(topic.FirstURL)) {
        results.push({
          title: topic.Text.split(" - ")[0] || topic.Text.slice(0, 80),
          url: topic.FirstURL,
          snippet: topic.Text,
          source: "DuckDuckGo",
        });
      }
    }

    return results;
  }
}

class TavilySearchProvider implements SearchProvider {
  name = "Tavily Search";
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async search(query: string): Promise<SearchResult[]> {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: this.apiKey,
        query,
        max_results: 5,
      }),
    });

    if (!res.ok) {
      throw new Error(`Tavily API returned status ${res.status}`);
    }

    const data = (await res.json()) as {
      results?: Array<{ title?: string; url?: string; content?: string }>;
    };

    return (data.results ?? [])
      .filter((r) => r.url && isSafeHttpUrl(r.url))
      .map((r) => ({
        title: r.title || r.url!,
        url: r.url!,
        snippet: r.content || "",
        source: "Tavily",
      }));
  }
}

export function createWebSearchProvider(
  settings: AgentSettings
): SearchProvider | null {
  if (!settings.webFallbackEnabled || settings.webProvider === "none") {
    return null;
  }

  if (settings.webProvider === "tavily") {
    if (!settings.tavilyApiKey?.trim()) {
      throw new Error(
        "Tavily provider is selected, but no API key is configured in Settings."
      );
    }
    return new TavilySearchProvider(settings.tavilyApiKey.trim());
  }

  return new DuckDuckGoInstantProvider();
}
