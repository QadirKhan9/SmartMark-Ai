import { buildValidatedPayload } from "../utils/serializer";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "SMARTMARK_GET_IMPORT_PAYLOAD") {
    buildValidatedPayload("chrome-extension")
      .then((payload) => {
        sendResponse({ ok: true, payload });
      })
      .catch((err) => {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : "Failed to read bookmarks",
        });
      });
    return true; // keep message channel open for async response
  }
  return false;
});

async function notifyDashboardTabs(reason: string, title?: string, url?: string) {
  await chrome.storage.local.set({
    smartmark_last_bookmark_change: Date.now(),
    smartmark_pending_sync: true,
  });

  try {
    const tabs = await chrome.tabs.query({
      url: [
        "https://smart-mark-ai.vercel.app/*",
        "http://localhost:3000/*",
      ],
    });
    for (const tab of tabs) {
      if (tab.id !== undefined) {
        chrome.tabs
          .sendMessage(tab.id, {
            type: "SMARTMARK_LIVE_SYNC_TRIGGER",
            reason,
            title,
            url,
          })
          .catch(() => {
            // Tab may not have content script ready yet
          });
      }
    }
  } catch {
    // Ignore if no matching tabs are open
  }
}

chrome.bookmarks.onCreated.addListener((_id, bookmark) => {
  if (bookmark.url) {
    void notifyDashboardTabs("created", bookmark.title, bookmark.url);
  }
});

chrome.bookmarks.onChanged.addListener((_id, changeInfo) => {
  void notifyDashboardTabs("changed", changeInfo.title, changeInfo.url);
});

chrome.bookmarks.onMoved.addListener(() => {
  void notifyDashboardTabs("moved");
});

chrome.bookmarks.onRemoved.addListener(() => {
  void chrome.storage.local.set({ smartmark_last_bookmark_change: Date.now() });
});
