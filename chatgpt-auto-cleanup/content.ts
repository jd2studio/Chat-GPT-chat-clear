
interface ChatGPTConversation {
  id: string;
  title: string;
  create_time: number | null;
  update_time: number | null;
  is_archived?: boolean;
}

interface ConversationAPIResponse {
  items?: ChatGPTConversation[];
  total?: number;
  limit?: number;
  offset?: number;
  has_more?: boolean;
}

const API_URL = "/backend-api/conversations";
const PAGE_SIZE = 50;
const MAX_CONVERSATIONS = 5000;

async function fetchConversationPage(
  offset: number
): Promise<ConversationAPIResponse> {
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(PAGE_SIZE),
    order: "updated"
  });

  const response = await fetch(
    `${API_URL}?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json"
      }
    }
  );

  if (!response.ok) {
    throw new Error(
      `ChatGPT API returned ${response.status}`
    );
  }

  return response.json();
}

async function scanAllConversations() {
  const results = new Map<string, ChatGPTConversation>();

  let offset = 0;
  let total: number | null = null;

  while (results.size < MAX_CONVERSATIONS) {
    const page = await fetchConversationPage(offset);
    const items = page.items ?? [];

    if (total === null && typeof page.total === "number") {
      total = page.total;
    }

    if (items.length === 0) break;

    for (const item of items) {
      if (!item.id) continue;

      results.set(item.id, {
        id: item.id,
        title: item.title || "Untitled conversation",
        create_time: item.create_time ?? null,
        update_time: item.update_time ?? null,
        is_archived: item.is_archived ?? false
      });
    }

    offset += items.length;

    if (
      page.has_more === false ||
      (total !== null && offset >= total) ||
      items.length < PAGE_SIZE
    ) {
      break;
    }
  }

  return {
    conversations: Array.from(results.values()),
    totalAvailable: total,
    truncated: results.size >= MAX_CONVERSATIONS
  };
}

chrome.runtime.onMessage.addListener(
  (message, _sender, sendResponse) => {
    if (message?.type !== "SCAN_CHATGPT_CONVERSATIONS") {
      return;
    }

    scanAllConversations()
      .then(result => {
        sendResponse({
          success: true,
          conversations: result.conversations,
          totalAvailable: result.totalAvailable,
          truncated: result.truncated,
          scannedAt: Date.now()
        });
      })
      .catch(error => {
        sendResponse({
          success: false,
          error: error instanceof Error
            ? error.message
            : "Conversation scan failed"
        });
      });

    return true;
  }
);
