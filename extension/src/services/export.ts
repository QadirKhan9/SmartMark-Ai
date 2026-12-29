import type { BookmarkImportPayload } from "@smartmark/shared";

export function downloadPayloadAsJson(payload: BookmarkImportPayload): void {
  const safeName = payload.profile.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const datePart = new Date(payload.exportedAt).toISOString().slice(0, 10);
  const filename = `smartmark-${safeName || "profile"}-${datePart}.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
