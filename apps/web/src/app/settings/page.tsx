"use client";

import * as React from "react";
import {
  HardDrive,
  Monitor,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { useTheme } from "next-themes";
import { clearAllLocalData } from "@/database/db";
import {
  DEFAULT_AGENT_SETTINGS,
  getAgentSettings,
  saveAgentSettings,
  type AgentSettings,
  type WebProviderType,
} from "@/services/settings-service";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  const [agentSettings, setAgentSettings] = React.useState<AgentSettings>(
    DEFAULT_AGENT_SETTINGS
  );
  const [savedBanner, setSavedBanner] = React.useState(false);
  const [storageEstimate, setStorageEstimate] = React.useState<string | null>(
    null
  );
  const [clearDialogOpen, setClearDialogOpen] = React.useState(false);
  const [clearing, setClearing] = React.useState(false);
  const [clearedBanner, setClearedBanner] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    void getAgentSettings().then(setAgentSettings);
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (est.usage !== undefined && est.quota !== undefined) {
            const usedMb = (est.usage / (1024 * 1024)).toFixed(2);
            const quotaMb = (est.quota / (1024 * 1024)).toFixed(0);
            setStorageEstimate(`${usedMb} MB used of ${quotaMb} MB browser quota`);
          }
        })
        .catch(() => {});
    }
  }, []);

  async function handleClearAllData() {
    setClearing(true);
    try {
      await clearAllLocalData();
      setAgentSettings(DEFAULT_AGENT_SETTINGS);
      setClearDialogOpen(false);
      setClearedBanner(true);
      setTimeout(() => setClearedBanner(false), 3000);
    } finally {
      setClearing(false);
    }
  }

  async function handleSaveAgentSettings(e: React.FormEvent) {
    e.preventDefault();
    const updated = await saveAgentSettings(agentSettings);
    setAgentSettings(updated);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Configure appearance, AI search routing, web fallback, and privacy
          preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
          <CardDescription>
            Choose how SmartMark AI looks on your device.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={mounted && theme === "light" ? "default" : "outline"}
            onClick={() => setTheme("light")}
          >
            <Sun className="h-4 w-4" />
            Light
          </Button>
          <Button
            type="button"
            variant={mounted && theme === "dark" ? "default" : "outline"}
            onClick={() => setTheme("dark")}
          >
            <Moon className="h-4 w-4" />
            Dark
          </Button>
          <Button
            type="button"
            variant={mounted && theme === "system" ? "default" : "outline"}
            onClick={() => setTheme("system")}
          >
            <Monitor className="h-4 w-4" />
            System
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4" />
            AI Search &amp; Web Fallback
          </CardTitle>
          <CardDescription>
            SmartMark always searches your local bookmark library first. Web
            fallback runs only if no saved bookmark meets your relevance
            threshold.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveAgentSettings} className="space-y-5">
            <div className="flex items-center justify-between gap-4 rounded-md border border-[var(--border)] p-3">
              <div>
                <p className="text-sm font-medium">Enable Web Fallback</p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  When local matches are below threshold, query the configured
                  external web provider.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={agentSettings.webFallbackEnabled ? "default" : "outline"}
                onClick={() =>
                  setAgentSettings((s) => ({
                    ...s,
                    webFallbackEnabled: !s.webFallbackEnabled,
                  }))
                }
              >
                {agentSettings.webFallbackEnabled ? "Enabled" : "Disabled"}
              </Button>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <Label htmlFor="threshold-range">
                  Local Relevance Threshold
                </Label>
                <span className="font-medium tabular-nums">
                  {Math.round(agentSettings.relevanceThreshold * 100)}%
                </span>
              </div>
              <input
                id="threshold-range"
                type="range"
                min={0.15}
                max={0.75}
                step={0.05}
                value={agentSettings.relevanceThreshold}
                onChange={(e) =>
                  setAgentSettings((s) => ({
                    ...s,
                    relevanceThreshold: Number(e.target.value),
                  }))
                }
                className="w-full accent-[var(--primary)]"
              />
              <p className="text-xs text-[var(--muted-foreground)]">
                Higher thresholds require stronger local matches before skipping
                web fallback.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="web-provider">Web Search Provider</Label>
              <select
                id="web-provider"
                value={agentSettings.webProvider}
                onChange={(e) =>
                  setAgentSettings((s) => ({
                    ...s,
                    webProvider: e.target.value as WebProviderType,
                  }))
                }
                className="flex h-9 w-full rounded-md border border-[var(--input)] bg-[var(--background)] px-3 text-sm"
              >
                <option value="duckduckgo">
                  DuckDuckGo Instant Answer (No API key)
                </option>
                <option value="tavily">
                  Tavily Search API (User-supplied key)
                </option>
                <option value="none">
                  None (Manual search-engine link only)
                </option>
              </select>
            </div>

            {agentSettings.webProvider === "tavily" && (
              <div className="space-y-1.5">
                <Label htmlFor="tavily-key">
                  Tavily API Key (stored locally in IndexedDB)
                </Label>
                <Input
                  id="tavily-key"
                  type="password"
                  value={agentSettings.tavilyApiKey ?? ""}
                  onChange={(e) =>
                    setAgentSettings((s) => ({
                      ...s,
                      tavilyApiKey: e.target.value,
                    }))
                  }
                  placeholder="tvly-..."
                />
              </div>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit">Save Search Settings</Button>
              {savedBanner && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400">
                  Saved to local IndexedDB.
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" />
            Privacy &amp; Local Storage
          </CardTitle>
          <CardDescription>
            SmartMark AI stores your bookmark library locally in your browser&apos;s
            IndexedDB database (`SmartMarkDB`, schema v2).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[var(--muted-foreground)]">
          <div className="space-y-2">
            <p>• No account or cloud database is used.</p>
            <p>
              • Your bookmark library is never uploaded to external AI or search
              providers—only your search query is sent when web fallback is
              triggered.
            </p>
            <p>
              • Removing a bookmark in SmartMark never deletes the original Chrome
              bookmark.
            </p>
          </div>

          {storageEstimate && (
            <div className="flex items-center gap-2 text-xs">
              <HardDrive className="h-3.5 w-3.5" />
              <span>{storageEstimate}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setClearDialogOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Clear Local Data
            </Button>
            {clearedBanner && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400">
                All local SmartMark data has been cleared.
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={clearDialogOpen}
        onOpenChange={setClearDialogOpen}
        title="Clear All Local Data"
        description="This permanently deletes all profiles, folders, bookmarks, collections, embeddings, and settings from SmartMark's IndexedDB. Your original Chrome bookmarks are not affected."
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setClearDialogOpen(false)}
            disabled={clearing}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleClearAllData}
            disabled={clearing}
          >
            {clearing ? "Clearing..." : "Clear Everything"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
