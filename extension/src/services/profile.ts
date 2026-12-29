export interface ExtensionProfileIdentity {
  id: string;
  name: string;
}

const STORAGE_KEY = "smartmark_profile_identity";

export async function getOrCreateProfileIdentity(): Promise<ExtensionProfileIdentity> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const existing = stored[STORAGE_KEY] as ExtensionProfileIdentity | undefined;

  if (existing && typeof existing.id === "string" && existing.id.length > 0) {
    return {
      id: existing.id,
      name: existing.name?.trim() || "Chrome Profile",
    };
  }

  const created: ExtensionProfileIdentity = {
    id: `chrome-${crypto.randomUUID()}`,
    name: "Chrome Profile",
  };

  await chrome.storage.local.set({ [STORAGE_KEY]: created });
  return created;
}

export async function updateProfileName(
  name: string
): Promise<ExtensionProfileIdentity> {
  const current = await getOrCreateProfileIdentity();
  const trimmed = name.trim() || "Chrome Profile";
  const updated: ExtensionProfileIdentity = {
    id: current.id,
    name: trimmed,
  };
  await chrome.storage.local.set({ [STORAGE_KEY]: updated });
  return updated;
}
