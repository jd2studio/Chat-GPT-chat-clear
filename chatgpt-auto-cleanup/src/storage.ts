
import { CleanupSettings, DEFAULT_SETTINGS } from "./types";

const SETTINGS_KEY = "cleanupSettings";

const isExtension = () =>
  typeof chrome !== "undefined" &&
  !!chrome.storage?.local;

export async function getSettings(): Promise<CleanupSettings> {
  if (isExtension()) {
    const result = await chrome.storage.local.get(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] ?? {}) };
  }

  const stored = localStorage.getItem(SETTINGS_KEY);
  return {
    ...DEFAULT_SETTINGS,
    ...(stored ? JSON.parse(stored) : {})
  };
}

export async function saveSettings(
  settings: CleanupSettings
): Promise<void> {
  if (isExtension()) {
    await chrome.storage.local.set({
      [SETTINGS_KEY]: settings
    });
    return;
  }

  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
