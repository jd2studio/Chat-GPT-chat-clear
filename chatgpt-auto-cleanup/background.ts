const DAILY_SCAN_ALARM = "chatgpt-auto-cleanup-daily-scan";

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.alarms.create(DAILY_SCAN_ALARM, { periodInMinutes: 24 * 60 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== DAILY_SCAN_ALARM) return;
  // Phase 1 placeholder: later phases will discover candidates and update
  // the review queue. No content is read or deleted in this build.
  await chrome.storage.local.set({ lastScheduledCheckAt: Date.now() });
});

chrome.runtime.onStartup.addListener(async () => {
  const existing = await chrome.alarms.get(DAILY_SCAN_ALARM);
  if (!existing) {
    await chrome.alarms.create(DAILY_SCAN_ALARM, { periodInMinutes: 24 * 60 });
  }
});
