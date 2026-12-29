"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { LibraryBackup } from "@smartmark/shared";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  HardDrive,
  Upload,
} from "lucide-react";
import { db } from "@/database/db";
import {
  createLibraryBackup,
  downloadBackupFile,
  parseAndValidateBackup,
  restoreLibraryBackup,
  type RestoreResult,
  type RestoreStrategy,
} from "@/services/backup-service";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FadeIn } from "@/components/ui/motion-primitives";

export default function BackupPage() {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [preview, setPreview] = React.useState<LibraryBackup | null>(null);
  const [strategy, setStrategy] = React.useState<RestoreStrategy>("merge");
  const [result, setResult] = React.useState<RestoreResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [storageEstimate, setStorageEstimate] = React.useState<string | null>(
    null
  );

  const counts = useLiveQuery(async () => {
    const [bookmarks, profiles, folders, collections] = await Promise.all([
      db.bookmarks.count(),
      db.profiles.count(),
      db.folders.count(),
      db.collections.count(),
    ]);
    return { bookmarks, profiles, folders, collections };
  }, []);

  React.useEffect(() => {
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
  }, [counts]);

  async function handleExport() {
    setError(null);
    setBusy(true);
    try {
      const backup = await createLibraryBackup();
      downloadBackupFile(backup);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export backup.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setResult(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const json = JSON.parse(text) as unknown;
      const validated = parseAndValidateBackup(json);
      setPreview(validated);
      setStrategy("merge");
    } catch (err) {
      setPreview(null);
      setError(
        err instanceof Error
          ? err.message
          : "Malformed or unsupported backup file."
      );
    } finally {
      e.target.value = "";
    }
  }

  async function handleRestore() {
    if (!preview) return;
    setError(null);
    setBusy(true);
    try {
      const res = await restoreLibraryBackup(preview, strategy);
      setResult(res);
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <FadeIn>
        <h1 className="text-2xl font-bold tracking-tight">Backup &amp; Restore</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Export your entire SmartMark library to a versioned JSON file or
          restore from a previous backup.
        </p>
      </FadeIn>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[var(--destructive)]/40 bg-[var(--destructive)]/10 p-4 text-sm text-[var(--destructive)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Restore Complete ({result.strategy})
            </CardTitle>
            <CardDescription>
              Restored {result.bookmarks} bookmarks, {result.folders} folders,{" "}
              {result.profiles} profiles, and {result.collections} collections.
              {result.skippedUnsafeUrls > 0
                ? ` Skipped ${result.skippedUnsafeUrls} unsafe URL(s).`
                : ""}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Export Library Backup</CardTitle>
            <CardDescription>
              Includes {counts?.bookmarks ?? 0} bookmarks,{" "}
              {counts?.profiles ?? 0} profiles, {counts?.folders ?? 0} folders,
              and {counts?.collections ?? 0} collections.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button type="button" onClick={handleExport} disabled={busy}>
              <Download className="h-4 w-4" />
              Download JSON Backup
            </Button>
            {storageEstimate && (
              <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                <HardDrive className="h-3.5 w-3.5" />
                <span>{storageEstimate}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Restore from Backup</CardTitle>
            <CardDescription>
              Validates the backup schema before making any changes. Merge is
              the safe default.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              <Upload className="h-4 w-4" />
              Select Backup File
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFileSelect}
            />
          </CardContent>
        </Card>
      </div>

      {preview && (
        <Card className="border-[var(--primary)]/40">
          <CardHeader>
            <CardTitle className="text-base">Restore Preview</CardTitle>
            <CardDescription>
              Backup created{" "}
              {new Date(preview.exportedAt).toLocaleString()} ·{" "}
              {preview.bookmarks.length} bookmarks · {preview.folders.length}{" "}
              folders · {preview.profiles.length} profiles ·{" "}
              {preview.collections.length} collections
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">Conflict Strategy</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={strategy === "merge" ? "default" : "outline"}
                  onClick={() => setStrategy("merge")}
                >
                  Merge (Safe Default)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={strategy === "replace" ? "destructive" : "outline"}
                  onClick={() => setStrategy("replace")}
                >
                  Replace Existing Library
                </Button>
              </div>
              <p className="text-xs text-[var(--muted-foreground)]">
                {strategy === "merge"
                  ? "Keeps existing records and adds or updates records from the backup."
                  : "Clears your current local SmartMark library and replaces it with the backup."}
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant={strategy === "replace" ? "destructive" : "default"}
                onClick={handleRestore}
                disabled={busy}
              >
                {busy ? "Restoring..." : "Confirm Restore"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreview(null)}
                disabled={busy}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
