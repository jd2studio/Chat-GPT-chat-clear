type DiscoveredConversation = {
  id: string;
  title: string;
  url: string;
  create_time: number | null;
  update_time: number | null;
  is_archived?: boolean;
  is_pinned?: boolean;
  date_is_estimate?: boolean;
};

type ScanResult = {
  success: boolean;
  conversations: DiscoveredConversation[];
  totalAvailable: number;
  truncated: boolean;
  scannedAt: number;
  source: "chatgpt-sidebar-dom";
  warning?: string;
};

const CHAT_LINK_SELECTOR = 'a[href*="/c/"], a[href*="/g/"]';
const MAX_SCROLL_ROUNDS = 12;
const SCROLL_PAUSE_MS = 350;

function findSidebarRoot(): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>("nav, aside, [data-testid*='sidebar']"));
  return candidates.find((element) => element.querySelector('a[href*="/c/"]')) ?? null;
}

function getDateHint(link: HTMLAnchorElement): number | null {
  const text = (link.parentElement?.parentElement?.innerText || "").toLowerCase();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (text.includes("yesterday")) return today - 86400000;
  if (text.includes("today")) return today;
  if (text.includes("previous 7 days") || text.includes("last 7 days")) return today - 3 * 86400000;
  if (text.includes("previous 30 days") || text.includes("last 30 days")) return today - 15 * 86400000;
  return null;
}

function extractConversations(sidebar: HTMLElement): DiscoveredConversation[] {
  const items = new Map<string, DiscoveredConversation>();
  sidebar.querySelectorAll<HTMLAnchorElement>(CHAT_LINK_SELECTOR).forEach((link) => {
    let url: URL;
    try {
      url = new URL(link.getAttribute("href") || "", location.origin);
    } catch {
      return;
    }
    if (url.origin !== location.origin || !/^\/(c|g)\//.test(url.pathname)) return;
    const parts = url.pathname.split("/").filter(Boolean);
    const id = parts[parts.length - 1];
    if (!id) return;
    const title = (link.getAttribute("aria-label") || link.innerText || link.textContent || "Untitled conversation").replace(/\s+/g, " ").trim();
    const pinned = Boolean(link.closest('[data-testid*="pinned"]')) || /unpin/i.test(link.parentElement?.innerText || "");
    if (!items.has(id)) {
      items.set(id, {
        id,
        title: title.slice(0, 250),
        url: url.href,
        create_time: null,
        update_time: getDateHint(link),
        is_archived: false,
        is_pinned: pinned,
        date_is_estimate: getDateHint(link) !== null
      });
    }
  });
  return [...items.values()];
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
  if (!sidebar) throw new Error("ChatGPT sidebar was not found. Open the sidebar, wait for conversations to load, and try again.");

  const scroller = findScrollContainer(sidebar);
  const originalTop = scroller.scrollTop;
  const found = new Map<string, DiscoveredConversation>();
  let stagnant = 0;

  for (let round = 0; round < MAX_SCROLL_ROUNDS; round += 1) {
    extractConversations(sidebar).forEach((item) => found.set(item.id, item));
    const beforeTop = scroller.scrollTop;
    const beforeCount = found.size;
    scroller.scrollTop = Math.min(scroller.scrollTop + Math.max(250, scroller.clientHeight * 0.8), scroller.scrollHeight);
    await new Promise((resolve) => window.setTimeout(resolve, SCROLL_PAUSE_MS));
    extractConversations(sidebar).forEach((item) => found.set(item.id, item));
    if (scroller.scrollTop === beforeTop && found.size === beforeCount) stagnant += 1;
    else stagnant = 0;
    if (stagnant >= 2 || scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight) break;
  }

  scroller.scrollTop = originalTop;
  return {
    success: true,
    conversations: [...found.values()],
    totalAvailable: found.size,
    truncated: true,
    scannedAt: Date.now(),
    source: "chatgpt-sidebar-dom",
    warning: "This scan includes conversations loaded in the sidebar only. Date-group estimates are approximate; unknown dates are not classified as inactive."
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "SCAN_CHATGPT_CONVERSATIONS") return;
  scanSidebar().then(sendResponse).catch((error: unknown) => sendResponse({
    success: false,
    conversations: [],
    totalAvailable: 0,
    truncated: true,
    scannedAt: Date.now(),
    source: "chatgpt-sidebar-dom",
    error: error instanceof Error ? error.message : "Sidebar scan failed"
  }));
  return true;
});
