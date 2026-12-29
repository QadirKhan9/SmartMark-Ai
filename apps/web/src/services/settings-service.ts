import { db } from "@/database/db";

export type WebProviderType = "none" | "duckduckgo" | "tavily";

export interface AgentSettings {
  webFallbackEnabled: boolean;
  relevanceThreshold: number;
  webProvider: WebProviderType;
  tavilyApiKey?: string;
}

const AGENT_SETTINGS_KEY = "agent_settings";

export const DEFAULT_AGENT_SETTINGS: AgentSettings = {
  webFallbackEnabled: true,
  relevanceThreshold: 0.35,
  webProvider: "duckduckgo",
};

export async function getAgentSettings(): Promise<AgentSettings> {
  const row = await db.settings.get(AGENT_SETTINGS_KEY);
  if (!row || typeof row.value !== "object" || row.value === null) {
    return DEFAULT_AGENT_SETTINGS;
  }

  const val = row.value as Partial<AgentSettings>;
  return {
    webFallbackEnabled:
      typeof val.webFallbackEnabled === "boolean"
        ? val.webFallbackEnabled
        : DEFAULT_AGENT_SETTINGS.webFallbackEnabled,
    relevanceThreshold:
      typeof val.relevanceThreshold === "number" &&
      val.relevanceThreshold >= 0.1 &&
      val.relevanceThreshold <= 0.9
        ? val.relevanceThreshold
        : DEFAULT_AGENT_SETTINGS.relevanceThreshold,
    webProvider:
      val.webProvider === "none" ||
      val.webProvider === "duckduckgo" ||
      val.webProvider === "tavily"
        ? val.webProvider
        : DEFAULT_AGENT_SETTINGS.webProvider,
    tavilyApiKey:
      typeof val.tavilyApiKey === "string" ? val.tavilyApiKey : undefined,
  };
}

export async function saveAgentSettings(
  next: Partial<AgentSettings>
): Promise<AgentSettings> {
  const current = await getAgentSettings();
  const merged: AgentSettings = {
    ...current,
    ...next,
  };

  await db.settings.put({
    key: AGENT_SETTINGS_KEY,
    value: merged,
    updatedAt: Date.now(),
  });

  return merged;
}
