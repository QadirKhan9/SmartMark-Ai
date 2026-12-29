"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  validateImportPayload,
  type BookmarkImportPayload,
} from "@smartmark/shared";
import {
  CheckCircle2,
  Chrome,
  FileJson,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  AlertCircle,
} from "lucide-react";
import type { Profile } from "@smartmark/shared";
import { db, DEFAULT_LOCAL_PROFILE_ID, ensureDefaultProfile } from "@/database/db";
import {
  deleteProfile,
  importBookmarkPayload,
  renameProfile,
  type ImportReport,
} from "@/services/import-service";
import { Badge } from "@/components/ui/badge";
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
import { FadeIn } from "@/components/ui/motion-primitives";

export default function ProfilesPage() {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [previewPayload, setPreviewPayload] =
    React.useState<BookmarkImportPayload | null>(null);
  const [overrideName, setOverrideName] = React.useState("");
  const [progress, setProgress] = React.useState<{
    percent: number;
    message: string;
  } | null>(null);
  const [report, setReport] = React.useState<ImportReport | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [extensionBusy, setExtensionBusy] = React.useState(false);

  const [editingProfileId, setEditingProfileId] = React.useState<string | null>(
    null
  );
  const [editingName, setEditingName] = React.useState("");
  const [deletingProfile, setDeletingProfile] = React.useState<Profile | null>(
    null
  );
  const [deletingBusy, setDeletingBusy] = React.useState(false);

  React.useEffect(() => {
    void ensureDefaultProfile();
  }, []);

  const profiles = useLiveQuery(
    () => db.profiles.orderBy("createdAt").toArray(),
    []
  );
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []);
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const syncLogs = useLiveQuery(
    () => db.syncLogs.orderBy("createdAt").reverse().limit(10).toArray(),
    []
  );

  const countsByProfile = React.useMemo(() => {
    const map: Record<string, { bookmarks: number; folders: number }> = {};
    for (const b of bookmarks ?? []) {
      map[b.profileId] ??= { bookmarks: 0, folders: 0 };
      map[b.profileId].bookmarks++;
    }
    for (const f of folders ?? []) {
      map[f.profileId] ??= { bookmarks: 0, folders: 0 };
      map[f.profileId].folders++;
    }
    return map;
  }, [bookmarks, folders]);

  async function runImport(
    payload: BookmarkImportPayload,
    customName?: string
  ) {
    setError(null);
    setReport(null);
    try {
      const result = await importBookmarkPayload(payload, {
        overrideProfileName: customName,
        onProgress: setProgress,
      });
      setReport(result);
      setPreviewPayload(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
      setProgress(null);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setReport(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validateImportPayload(parsed);
      if (!validated.success) {
        setError(validated.error);
        return;
      }
      setPreviewPayload(validated.data);
      setOverrideName(validated.data.profile.name);
    } catch {
      setError("Could not parse JSON file. Please select a valid SmartMark export.");
    } finally {
      e.target.value = "";
    }
  }

  function handleExtensionImport() {
    setError(null);
    setReport(null);
    setExtensionBusy(true);

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      window.removeEventListener("message", handleMessage);
      setExtensionBusy(false);
      setError(
        "SmartMark Chrome extension was not detected in this profile. Load extension/dist in chrome://extensions or use JSON Export/Import below."
      );
    }, 2500);

    function handleMessage(event: MessageEvent) {
      if (event.source !== window || !event.data) return;

      if (event.data.type === "SMARTMARK_EXTENSION_IMPORT_PAYLOAD") {
        settled = true;
        window.clearTimeout(timeoutId);
        window.removeEventListener("message", handleMessage);
        setExtensionBusy(false);

        const validated = validateImportPayload(event.data.payload);
        if (!validated.success) {
          setError(validated.error);
          return;
        }
        setPreviewPayload(validated.data);
        setOverrideName(validated.data.profile.name);
      } else if (event.data.type === "SMARTMARK_EXTENSION_IMPORT_ERROR") {
        settled = true;
        window.clearTimeout(timeoutId);
        window.removeEventListener("message", handleMessage);
        setExtensionBusy(false);
        setError(event.data.error ?? "Extension failed to read bookmarks.");
      }
    }

    window.addEventListener("message", handleMessage);
    window.postMessage(
      { type: "SMARTMARK_EXTENSION_REQUEST_IMPORT" },
      window.location.origin
    );
  }

  async function handleSaveRename(profileId: string) {
    try {
      await renameProfile(profileId, editingName);
      setEditingProfileId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename profile.");
    }
  }

  async function handleConfirmDelete() {
    if (!deletingProfile) return;
    setError(null);
    setDeletingBusy(true);
    try {
      await deleteProfile(deletingProfile.id);
      setDeletingProfile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete profile.");
    } finally {
      setDeletingBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <FadeIn className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Chrome Profiles</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Import bookmarks from the current Chrome profile extension or
            consolidate multiple profiles via JSON export/import.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileJson className="h-4 w-4" />
            Import JSON
          </Button>
          <Button
            type="button"
            onClick={handleExtensionImport}
            disabled={extensionBusy}
          >
            <RefreshCw
              className={`h-4 w-4 ${extensionBusy ? "animate-spin" : ""}`}
            />
            {extensionBusy ? "Connecting..." : "Import from Extension"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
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

      {progress && (
        <Card>
          <CardContent className="pt-5">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-medium">{progress.message}</span>
              <span className="text-[var(--muted-foreground)]">
                {progress.percent}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--muted)]">
              <div
                className="h-full bg-[var(--primary)] transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {report && (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Import Complete — {report.profileName}
            </CardTitle>
            <CardDescription>
              {report.importedBookmarks} new, {report.updatedBookmarks} updated,{" "}
              {report.skippedBookmarks} unchanged, {report.importedFolders} new
              folders, {report.errorCount} warnings/skipped.
            </CardDescription>
          </CardHeader>
          {report.errors.length > 0 && (
            <CardContent>
              <ul className="space-y-1 text-xs text-[var(--muted-foreground)]">
                {report.errors.slice(0, 5).map((err, i) => (
                  <li key={i}>• {err}</li>
                ))}
              </ul>
            </CardContent>
          )}
        </Card>
      )}

      {previewPayload && (
        <Card className="border-[var(--primary)]/40">
          <CardHeader>
            <CardTitle className="text-base">Confirm Profile Import</CardTitle>
            <CardDescription>
              Ready to import {previewPayload.bookmarks.length} bookmarks and{" "}
              {previewPayload.folders.length} folders from{" "}
              <code>{previewPayload.profile.id}</code>. Re-importing updates
              matching records without creating duplicates.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor="import-profile-name">Profile Display Name</Label>
              <Input
                id="import-profile-name"
                value={overrideName}
                onChange={(e) => setOverrideName(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                onClick={() => runImport(previewPayload, overrideName)}
              >
                <Upload className="h-4 w-4" />
                Start Import
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreviewPayload(null)}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Imported Profiles List */}
      <div className="grid gap-4 md:grid-cols-2">
        {(profiles ?? []).map((profile) => {
          const counts = countsByProfile[profile.id] ?? {
            bookmarks: 0,
            folders: 0,
          };
          const isEditing = editingProfileId === profile.id;

          return (
            <Card key={profile.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--muted)]">
                      <Chrome className="h-4 w-4" />
                    </div>
                    <div>
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="h-7 w-44 text-sm"
                          />
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => handleSaveRename(profile.id)}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => setEditingProfileId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <CardTitle className="text-base">
                            {profile.name}
                          </CardTitle>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            aria-label={`Rename ${profile.name}`}
                            onClick={() => {
                              setEditingProfileId(profile.id);
                              setEditingName(profile.name);
                            }}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          {profile.id !== DEFAULT_LOCAL_PROFILE_ID && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-[var(--destructive)]"
                              aria-label={`Delete ${profile.name}`}
                              title="Delete profile"
                              onClick={() => setDeletingProfile(profile)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      )}
                      <p className="text-xs text-[var(--muted-foreground)]">
                        ID: {profile.id}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline">{profile.source}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                <span>
                  {counts.bookmarks} bookmarks · {counts.folders} folders
                </span>
                <span>
                  {profile.lastImportedAt
                    ? `Imported ${new Date(profile.lastImportedAt).toLocaleString()}`
                    : "Manual local profile"}
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Sync Logs */}
      {syncLogs && syncLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Import History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {syncLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2 last:border-0 last:pb-0"
              >
                <div className="flex items-center gap-2">
                  <Badge
                    variant={log.status === "success" ? "secondary" : "outline"}
                  >
                    {log.status}
                  </Badge>
                  <span className="font-medium">{log.profileId}</span>
                </div>
                <span className="text-[var(--muted-foreground)]">
                  {log.importedCount} imported · {log.skippedCount} skipped ·{" "}
                  {log.errorCount} warnings ·{" "}
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(deletingProfile)}
        onOpenChange={(open) => {
          if (!open) setDeletingProfile(null);
        }}
        title="Delete Profile"
        description="This removes the profile and its imported folders and bookmarks from SmartMark's local library only. Your original Chrome bookmarks are never modified."
      >
        {deletingProfile && (
          <div className="space-y-4">
            <div className="rounded-md border border-[var(--border)] bg-[var(--muted)]/50 p-3 text-sm">
              <p className="font-medium">{deletingProfile.name}</p>
              <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                {countsByProfile[deletingProfile.id]?.bookmarks ?? 0} bookmarks ·{" "}
                {countsByProfile[deletingProfile.id]?.folders ?? 0} folders
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingProfile(null)}
                disabled={deletingBusy}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmDelete}
                disabled={deletingBusy}
              >
                {deletingBusy ? "Deleting..." : "Delete Profile"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
