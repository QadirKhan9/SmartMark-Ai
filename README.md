# SmartMark AI

**SmartMark AI** is a local-first bookmark management and semantic discovery application for desktop Chrome. It consolidates bookmarks from multiple Chrome profiles into a single browser-local IndexedDB library and combines keyword search, local semantic embeddings, and optional web-search fallback.

---

## Architecture

- **`apps/web`** — Next.js App Router, React, TypeScript, Tailwind CSS, `motion`, and Dexie.js (IndexedDB).
- **`extension`** — Chrome Manifest V3 extension (`bookmarks` and `storage` permissions only; host permissions restricted to `http://localhost:3000/*`).
- **`packages/shared`** — Shared TypeScript interfaces and Zod validation schemas (`BookmarkImportPayloadSchema`, `LibraryBackupSchema`).

### Privacy & Storage Model

- **Local-only storage:** All profiles, folders, bookmarks, collections, embeddings, and settings live in your browser's `SmartMarkDB` IndexedDB database.
- **No cloud database or account:** Nothing is uploaded automatically.
- **Non-destructive:** Editing or removing bookmarks in SmartMark never modifies or deletes your source Chrome bookmarks.
- **Bookmark-first AI search:** Queries search your local library first. Only if no local result meets your configured relevance threshold (and web fallback is enabled) is the query string sent to your chosen web search provider.

---

## Getting Started

### 1. Install Dependencies

```powershell
npm install
```

### 2. Run the Web Dashboard

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in Google Chrome.

### 3. Build & Load the Chrome Extension

```powershell
npm run build:extension
```

This outputs the unpacked extension into `extension/dist/`.

To install it in Chrome:
1. Open `chrome://extensions` in your Chrome profile.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select `extension/dist`.

### 4. Consolidate Multiple Chrome Profiles

Because Chrome isolates each profile's extension storage and bookmarks:
1. Install the extension in **Chrome Profile A**, open `http://localhost:3000/profiles`, and click **Import from Extension** (or export a JSON file from the extension popup).
2. Switch to **Chrome Profile B**, install the extension there, and click **Export Profile JSON** in the popup.
3. Return to your SmartMark dashboard and click **Import JSON** to merge Profile B into the same library while preserving each profile's identity and folder hierarchy.

---

## Backup & Restore

- Go to **Backup & Restore** (`/backup`) to download a versioned JSON backup (`schemaVersion: 1`) containing all profiles, folders, bookmarks, collections, and settings.
- Restoring validates the file schema with Zod before writing and defaults to **Merge** mode (safe default) with an optional **Replace** mode.

---

## Offline Behavior

- **Works offline:** Viewing bookmarks, editing metadata, managing folders and collections, keyword search, and JSON backup/restore.
- **Semantic search offline:** Uses `Xenova/all-MiniLM-L6-v2` via `@huggingface/transformers` inside a background Web Worker with browser caching enabled. After the model is downloaded once on **AI Search -> Index Library**, semantic search works offline.
- **Requires internet:** First-time embedding model download and external web fallback.

---

## Scripts & Testing

```powershell
# Run unit and integration tests
npm test

# Build extension
npm run build:extension

# Production build & lint
npm run build
npm run lint
```

---

## Troubleshooting

- **Extension not detected on `/profiles`:** Ensure `extension/dist` is loaded in the active Chrome profile and refresh `http://localhost:3000/profiles` after loading the extension. Alternatively, use **Export Profile JSON** from the extension popup and **Import JSON** on `/profiles`.
- **Model download fails or is slow:** Keyword search continues working without the embedding model. Check your internet connection for the initial model download, then click **Index Library** again.
- **Web fallback returns no results:** DuckDuckGo Instant Answer works without an API key for general/encyclopedic queries; for broader web search results, configure a Tavily API key in **Settings** (`/settings`) or use the manual search link.
