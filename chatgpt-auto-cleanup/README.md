# ChatGPT Auto Cleanup

Chrome Manifest V3 extension built with React, TypeScript, Vite and Tailwind-ready styling.

## Phase 1 status

- [x] Manifest V3 configuration
- [x] React + TypeScript popup UI
- [x] Settings page
- [x] Local settings storage
- [x] Daily alarm scaffold
- [x] ChatGPT content-script scaffold
- [ ] Chat discovery
- [ ] Uploaded-file discovery
- [ ] Inactivity calculation
- [ ] Review queue and confirmation
- [ ] Deletion integration

**Safety:** Phase 1 does not read, upload, archive, or delete any ChatGPT content. The daily alarm only records when it runs. The interface is a foundation, not a functioning cleanup engine.

## Requirements

- Node.js 20+
- Google Chrome

## Install dependencies and build

```bash
npm install
npm run build
```

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select the project `dist` folder after building.

## Development

```bash
npm run dev
```

The Vite development server is for UI development. Chrome extension APIs are available in the built extension, not in a normal browser tab.

## Important technical notes

- Chrome alarms are best-effort and may run later than scheduled.
- The extension can only run while Chrome is available; it cannot guarantee cleanup while the browser is closed.
- ChatGPT does not provide a general public API for deleting arbitrary conversations and Library files. Future discovery and deletion must be validated against the live UI and current platform behavior.
- Use the review-first workflow. Do not implement unattended deletion until candidate detection, exclusions, backups, and confirmation are tested.

## Online conversation discovery (v0.3.1)

- The scanner reads conversation links and titles from the currently loaded ChatGPT sidebar DOM.
- It does not call ChatGPT's private conversation API and does not read cookies, authorization headers, or session tokens.
- It scrolls the sidebar for a limited number of rounds and deduplicates conversations by ID.
- Coverage is limited to entries rendered by the sidebar during the scan. It is not a guaranteed account-wide inventory.
- Sidebar date groups are not currently parsed reliably; activity dates remain unknown unless a supported DOM hint is present. Unknown and estimated dates must never be treated as confirmed inactivity candidates.
- The scanner is read-only. It does not delete, archive, or modify conversations.
- This change has been committed to source. A production build and live Chrome test are still required before calling the scanner verified.

## Online conversation discovery (v0.3.1)

- Reads conversation links and titles from the currently loaded ChatGPT sidebar DOM.
- Does not call private conversation APIs or read cookies, authorization headers, or session tokens.
- Scrolls the sidebar for a limited number of rounds and deduplicates entries by conversation ID.
- Coverage is limited to entries rendered by the sidebar during the scan. It is not a guaranteed account-wide inventory.
- Exact activity timestamps are unavailable from the DOM. Date groups may be shown as rough estimates only; unknown dates must not be classified as inactive.
- The scanner is read-only and does not delete or archive conversations.
- Source changes have been committed. A production build and live Chrome test are still required before this scanner can be considered verified.
