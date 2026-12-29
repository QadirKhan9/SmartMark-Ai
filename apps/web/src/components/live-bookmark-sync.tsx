"use client";

import * as React from "react";
import { validateImportPayload } from "@smartmark/shared";
import { RefreshCw } from "lucide-react";
import { importBookmarkPayload } from "@/services/import-service";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LiveBookmarkSync() {
  const [extensionReady, setExtensionReady] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const syncingRef = React.useRef(false);

  const showNotice = React.useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const triggerLiveFetch = React.useCallback(
    (silent = false) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      setSyncing(true);

      const timeoutId = window.setTimeout(() => {
        if (!syncingRef.current) return;
        syncingRef.current = false;
        setSyncing(false);
        if (!silent) {
          showNotice("Extension not detected");
        }
      }, 2500);

      window.postMessage(
        { type: "SMARTMARK_EXTENSION_REQUEST_IMPORT", silent },
        window.location.origin
      );

      (triggerLiveFetch as { _timeoutId?: number })._timeoutId = timeoutId;
    },
    [showNotice]
  );

  React.useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source !== window || !event.data) return;

      if (event.data.type === "SMARTMARK_EXTENSION_PONG") {
        setExtensionReady(true);
        return;
      }

      if (event.data.type === "SMARTMARK_LIVE_SYNC_TRIGGER") {
        setExtensionReady(true);
        triggerLiveFetch(true);
        return;
      }

      if (event.data.type === "SMARTMARK_EXTENSION_IMPORT_PAYLOAD") {
        const tid = (triggerLiveFetch as { _timeoutId?: number })._timeoutId;
        if (tid) window.clearTimeout(tid);
        setExtensionReady(true);

        const validated = validateImportPayload(event.data.payload);
        if (!validated.success) {
          syncingRef.current = false;
          setSyncing(false);
          return;
        }

        importBookmarkPayload(validated.data)
          .then((report) => {
            const added = report.importedBookmarks;
            const updated = report.updatedBookmarks;
            if (added > 0) {
              showNotice(`+${added} new`);
            } else if (updated > 0) {
              showNotice(`${updated} updated`);
            } else if (!event.data.silent) {
              showNotice("Up to date");
            }
          })
          .catch(() => {
            if (!event.data.silent) {
              showNotice("Fetch failed");
            }
          })
          .finally(() => {
            syncingRef.current = false;
            setSyncing(false);
          });
        return;
      }

      if (event.data.type === "SMARTMARK_EXTENSION_IMPORT_ERROR") {
        const tid = (triggerLiveFetch as { _timeoutId?: number })._timeoutId;
        if (tid) window.clearTimeout(tid);
        syncingRef.current = false;
        setSyncing(false);
        if (!event.data.silent) {
          showNotice("Extension error");
        }
      }
    }

    window.addEventListener("message", handleMessage);
    window.postMessage(
      { type: "SMARTMARK_EXTENSION_PING" },
      window.location.origin
    );

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [showNotice, triggerLiveFetch]);

  return (
    <div className="flex items-center gap-2">
      {notice && (
        <span className="hidden font-mono text-xs text-[var(--muted-foreground)] sm:inline-block">
          {notice}
        </span>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={() => triggerLiveFetch(false)}
        disabled={syncing}
        title={
          extensionReady
            ? "Live sync active — click to fetch new Chrome bookmarks"
            : "Fetch new bookmarks from the Chrome extension"
        }
      >
        {syncing ? (
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--muted-foreground)]" strokeWidth={1.5} />
        ) : (
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              extensionReady
                ? "bg-[#4cc38a]"
                : "bg-[var(--muted-foreground)]/50"
            )}
            aria-hidden="true"
          />
        )}
        <span className="hidden sm:inline">
          {syncing ? "Fetching" : "Live Fetch"}
        </span>
      </Button>
    </div>
  );
}
