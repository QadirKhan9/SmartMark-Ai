import { extractBookmarkTree } from "../services/bookmarks";
import { downloadPayloadAsJson } from "../services/export";
import {
  getOrCreateProfileIdentity,
  updateProfileName,
} from "../services/profile";
import { buildValidatedPayload } from "../utils/serializer";

const DASHBOARD_PROFILES_URL = "https://smart-mark-ai.vercel.app/profiles";

async function init() {
  const nameInput = document.getElementById("profile-name") as HTMLInputElement;
  const profileIdEl = document.getElementById("profile-id") as HTMLParagraphElement;
  const bookmarkCountEl = document.getElementById("bookmark-count") as HTMLElement;
  const folderCountEl = document.getElementById("folder-count") as HTMLElement;
  const statusEl = document.getElementById("status") as HTMLParagraphElement;
  const saveNameBtn = document.getElementById("save-name-btn") as HTMLButtonElement;
  const openDashboardBtn = document.getElementById(
    "open-dashboard-btn"
  ) as HTMLButtonElement;
  const exportJsonBtn = document.getElementById("export-json-btn") as HTMLButtonElement;

  const setStatus = (msg: string) => {
    statusEl.textContent = msg;
  };

  try {
    const [profile, tree] = await Promise.all([
      getOrCreateProfileIdentity(),
      extractBookmarkTree(),
    ]);

    nameInput.value = profile.name;
    profileIdEl.textContent = `ID: ${profile.id}`;
    bookmarkCountEl.textContent = String(tree.bookmarks.length);
    folderCountEl.textContent = String(tree.folders.length);
  } catch (err) {
    setStatus(err instanceof Error ? err.message : "Failed to load profile.");
  }

  saveNameBtn.addEventListener("click", async () => {
    const updated = await updateProfileName(nameInput.value);
    nameInput.value = updated.name;
    setStatus(`Saved profile name "${updated.name}".`);
  });

  exportJsonBtn.addEventListener("click", async () => {
    try {
      setStatus("Preparing validated JSON export...");
      await updateProfileName(nameInput.value);
      const payload = await buildValidatedPayload("json-import");
      downloadPayloadAsJson(payload);
      setStatus(
        `Exported ${payload.bookmarks.length} bookmarks and ${payload.folders.length} folders.`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Export failed.");
    }
  });

  openDashboardBtn.addEventListener("click", async () => {
    await updateProfileName(nameInput.value);
    chrome.tabs.create({ url: DASHBOARD_PROFILES_URL });
  });
}

void init();
