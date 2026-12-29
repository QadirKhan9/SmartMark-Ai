window.addEventListener("message", (event) => {
  if (event.source !== window || !event.data) return;

  if (event.data.type === "SMARTMARK_EXTENSION_PING") {
    window.postMessage(
      { type: "SMARTMARK_EXTENSION_PONG", version: "0.1.0" },
      window.location.origin
    );
    return;
  }

  if (event.data.type === "SMARTMARK_EXTENSION_REQUEST_IMPORT") {
    chrome.runtime.sendMessage(
      { type: "SMARTMARK_GET_IMPORT_PAYLOAD" },
      (response) => {
        if (chrome.runtime.lastError) {
          window.postMessage(
            {
              type: "SMARTMARK_EXTENSION_IMPORT_ERROR",
              error: chrome.runtime.lastError.message,
            },
            window.location.origin
          );
          return;
        }

        if (response?.ok && response.payload) {
          window.postMessage(
            {
              type: "SMARTMARK_EXTENSION_IMPORT_PAYLOAD",
              payload: response.payload,
              silent: Boolean(event.data.silent),
            },
            window.location.origin
          );
        } else {
          window.postMessage(
            {
              type: "SMARTMARK_EXTENSION_IMPORT_ERROR",
              error: response?.error ?? "Failed to read Chrome bookmarks.",
              silent: Boolean(event.data.silent),
            },
            window.location.origin
          );
        }
      }
    );
  }
});

// Forward live bookmark events from Chrome background service worker to dashboard
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "SMARTMARK_LIVE_SYNC_TRIGGER") {
    window.postMessage(
      {
        type: "SMARTMARK_LIVE_SYNC_TRIGGER",
        reason: message.reason,
        title: message.title,
        url: message.url,
      },
      window.location.origin
    );
  }
});
