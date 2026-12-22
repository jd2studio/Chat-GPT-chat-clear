type DateHint = { timestamp: number | null; label: string };

interface DiscoveredConversation {
  id: string;
  title: string;
  url: string;
  create_time: number | null;
  update_time: number | null;
  is_archived?: boolean;
  is_pinned?: boolean;
  date_is_estimate?: boolean;
}

interface ScanResult {
  success: boolean;
  conversations: DiscoveredConversation[];
  totalAvailable: number;
  truncated: boolean;
  scannedAt: number;
  source: "chatgpt-sidebar-dom";
  warning?: string;
}

const CHAT_LINK_SELECTOR = 'a[href*="/c/"], a[href*="/g/"]';
const MAX_SCROLL_ROUNDS = 12;
const SCROLL_PAUSE_MS = 350;

function normalizeHref(href: string): string | null {
  try {
    const url = new URL(href, location.origin);
    if (url.origin !== location.origin) return null;
    if (!/^\/(c|g)\//.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function findSidebarRoot(): HTMLElement | null {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      'nav, [data-testid*="sidebar"], aside'
    )
  );

  return candidates.find((element) =>
    element.querySelector(CHAT_LINK_SELECTOR)
  ) ?? null;
}

function getDateHint(link: HTMLAnchorElement, sidebar: HTMLElement): DateHint {
  const containers: HTMLElement[] = [];
  let node: HTMLElement | null = link;
  for (let depth = 0; node && depth < 5; depth += 1) {
    containers.push(node);
    if (node.parentElement) node = node.parentElement;
    else node = null;
  }

  const sidebarText = (sidebar.innerText || "").slice(0, 30000);
  const labels = [
    "Today",
    "Yesterday",
    "Previous 7 Days",
    "Previous 30 Days",
    "Last 7 days",
    "Last 30 days",
    "Earlier"
  ];

  let groupText = "";
  for (const container of containers) {
    const text = (container.innerText || "").trim();
    if (text && text.length < 1500) {
      groupText = text;
      break;
    }
  }

  const normalized = groupText.toLowerCase();
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  if (normalized.includes("yesterday")) {
    return { timestamp: startOfToday - 86400000, label: "Yesterday (estimated)" };
  }
  if (normalized.includes("today")) {
    return { timestamp: startOfToday, label: "Today (estimated)" };
  }
  if (normalized.includes("previous 7 days") || normalized.includes("last 7 days")) {
    return { timestamp: startOfToday - 3 * 86400000, label: "Previous 7 days (estimated)" };
  }
  if (normalized.includes("previous 30 days") || normalized.includes("last 30 days")) {
    return { timestamp: startOfToday - 15 * 86400000, label: "Previous 30 days (estimated)" };
  }

  // Look for explicit section headings before the conversation in the DOM.
  const allText = labels.join(" ").toLowerCase();
  void allText;
  void sidebarText;
  return { timestamp: null, label: "Unknown" };
}

function extractConversations(sidebar: HTMLElement): DiscoveredConversation[] {
  const byId = new Map<string, DiscoveredConversation>();

  sidebar.querySelectorAll<HTMLAnchorElement>(CHAT_LINK_SELECTOR).forEach((link) => {
    const url = normalizeHref(link.getAttribute("href") || "");
    if (!url) return;

    const path = new URL(url).pathname;
    const id = path.split("/").filter(Boolean).at(-1);
    if (!id) return;

    const title =
      link.getAttribute("aria-label")?.trim() ||
      link.querySelector("[data-testid]")?.textContent?.trim() ||
      link.innerText?.trim() ||
      link.textContent?.trim() ||
      "Untitled conversation";

    const hint = getDateHint(link, sidebar);
    const pinned =
      Boolean(link.closest('[data-testid*="pinned"]')) ||
      /unpin/i.test(link.parentElement?.innerText || "");

    const previous = byId.get(id);
    if (!previous) {
      byId.set(id, {
        id,
        title: title.replace(/\s+/g, " ").slice(0, 250),
        url,
        create_time: null,
        update_time: hint.timestamp,
        is_archived: false,
        is_pinned: pinned,
        date_is_estimate: hint.timestamp !== null
      });
    }
  });

  return Array.from(byId.values());
}

function findScrollContainer(sidebar: HTMLElement): HTMLElement {
  let node: HTMLElement | null = sidebar;
  while (node && node !== document.body) {
    if (node.scrollHeight > node.clientHeight + 100) return node;
    node = node.parentElement;
  }
  return sidebar;
}

async function scanSidebar(): Promise<ScanResult> {
  const sidebar = findSidebarRoot();
  if (!sidebar) {
    throw new Error(
      "ChatGPT sidebar was not found. Open the sidebar, wait for conversations to load, and try again."
    );
  }

  const scrollContainer = findScrollContainer(sidebar);
  const originalTop = scrollContainer.scrollTop;
  const collected = new Map<string, DiscoveredConversation>();
  let stableRounds = 0;

  for (let round = 0; round < MAX_SCROLL_ROUNDS; round += 1) {
    extractConversations(sidebar).forEach((item) => collected.set(item.id, item));

    const before = scrollContainer.scrollTop;
    scrollContainer.scrollTop = Math.min(
      scrollContainer.scrollTop + Math.max(300, scrollContainer.clientHeight * 0.8),
      scrollContainer.scrollHeight
    );

    await new Promise((resolve) => window.setTimeout(resolve, SCROLL_PAUSE_MS));

    const after = scrollContainer.scrollTop;
    const sizeBefore = collected.size;
    extractConversations(sidebar).forEach((item) => collected.set(item.id, item));

    if (after === before && collected.size === sizeBefore) stableRounds += 1;
    else stableRounds = 0;

    if (stableRounds >= 2 || after + scrollContainer.clientHeight >= scrollContainer.scrollHeight) {
      extractConversations(sidebar).forEach((item) => collected.set(item.id, item));
      break;
    }
  }

  scrollContainer.scrollTop = originalTop;

  return {
    success: true,
    conversations: Array.from(collected.values()),
    totalAvailable: collected.size,
    truncated: true,
    scannedAt: Date.now(),
    source: "chatgpt-sidebar-dom",
    warning: "Only conversations loaded in the visible ChatGPT sidebar were scanned. Sidebar date groups, when detected, are approximate; unknown dates are not classified as inactive."
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "SCAN_CHATGPT_CONVERSATIONS") return;

  scanSidebar()
    .then(sendResponse)
    .catch((error: unknown) => {
      sendResponse({
        success: false,
        conversations: [],
        totalAvailable: 0,
        truncated: true,
        scannedAt: Date.now(),
        source: "chatgpt-sidebar-dom",
        error: error instanceof Error ? error.message : "Sidebar scan failed"
      });
    });

  return true;
});
