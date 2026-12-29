import type { ImportBookmark, ImportFolder } from "@smartmark/shared";

export interface ExtractedBookmarkTree {
  folders: ImportFolder[];
  bookmarks: ImportBookmark[];
}

/**
 * Recursively extracts folders and bookmarks from the current Chrome profile.
 * Preserves nested folder relationships and source Chrome IDs.
 */
export async function extractBookmarkTree(): Promise<ExtractedBookmarkTree> {
  const tree = await chrome.bookmarks.getTree();
  const folders: ImportFolder[] = [];
  const bookmarks: ImportBookmark[] = [];

  function walk(
    node: chrome.bookmarks.BookmarkTreeNode,
    parentFolderId: string | null,
    isRoot: boolean
  ) {
    if (node.url) {
      bookmarks.push({
        sourceId: node.id,
        parentSourceId: parentFolderId,
        title: node.title || node.url,
        url: node.url,
        dateAdded: node.dateAdded,
      });
      return;
    }

    let currentFolderId = parentFolderId;
    if (!isRoot) {
      folders.push({
        sourceId: node.id,
        parentSourceId: parentFolderId,
        title: node.title || "Untitled Folder",
      });
      currentFolderId = node.id;
    }

    if (node.children) {
      for (const child of node.children) {
        walk(child, currentFolderId, false);
      }
    }
  }

  for (const rootNode of tree) {
    walk(rootNode, null, true);
  }

  return { folders, bookmarks };
}
