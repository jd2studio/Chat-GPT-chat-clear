
import { useEffect, useState } from "react";
import {
  Sparkles,
  Settings2,
  Shield,
  Search,
  Play,
  MessageSquare,
  Clock3,
  FileText,
  ExternalLink,
  RefreshCw,
  Info
} from "lucide-react";

import { getSettings } from "../storage";
import {
  CleanupSettings,
  DiscoveredConversation,
  ConversationScanResult
} from "../types";


const INACTIVITY_DAYS = 90;

function getInactivityStatus(updatedAt: number | null, dateIsEstimate = false) {
  if (!updatedAt) return { status: "unknown", label: "Date unavailable" };
  const timestamp = updatedAt < 100000000000 ? updatedAt * 1000 : updatedAt;
  const days = Math.floor((Date.now() - timestamp) / 86400000);
  if (days >= 90 && !dateIsEstimate) return { status: "eligible", label: `${days} days inactive` };
  if (dateIsEstimate) return { status: "estimated", label: "Approximate date only" };
  return { status: "active", label: `${days} days ago` };
}

export default function App() {
  const [settings, setSettings] =
    useState<CleanupSettings | null>(null);

  const [conversations, setConversations] =
    useState<DiscoveredConversation[]>([]);

  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [lastScan, setLastScan] = useState<number | null>(null);

  useEffect(() => {
    getSettings().then(setSettings).catch(console.error);
  }, []);

  const openSettings = () => {
    if (
      typeof chrome !== "undefined" &&
      chrome.runtime?.openOptionsPage
    ) {
      chrome.runtime.openOptionsPage();
    } else {
      window.location.href = "options.html";
    }
  };

  const scanChatGPT = async () => {
    setScanning(true);
    setError("");

    try {
      if (
        typeof chrome === "undefined" ||
        !chrome.tabs?.query
      ) {
        throw new Error(
          "Install the Chrome extension to scan your ChatGPT conversations."
        );
      }

      const tabs = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true
      });

      const tab = tabs[0];

      if (
        !tab?.id ||
        !(
          tab.url?.startsWith("https://chatgpt.com/") ||
          tab.url?.startsWith("https://chat.openai.com/")
        )
      ) {
        throw new Error(
          "Open ChatGPT in a Chrome tab before scanning."
        );
      }

      const result = await chrome.tabs.sendMessage(
        tab.id,
        { type: "SCAN_CHATGPT_CONVERSATIONS" }
      ) as ConversationScanResult;

      if (!result?.success) {
        throw new Error("Unable to scan conversations.");
      }

      setConversations(result.conversations || []);
      setLastScan(result.scannedAt);
      if (result.warning) setError(result.warning);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setScanning(false);
    }
  };

  const openConversation = (url: string) => {
    if (
      typeof chrome !== "undefined" &&
      chrome.tabs?.create
    ) {
      chrome.tabs.create({ url });
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const inactivityDays = settings?.inactivityDays ?? 90;

  const eligibleConversations = conversations.filter(
  item => getInactivityStatus(item.update_time, item.date_is_estimate).status === "eligible"
);

const activeConversations = conversations.filter(
  item => getInactivityStatus(item.update_time, item.date_is_estimate).status === "active"
);

const unknownConversations = conversations.filter(
  item => getInactivityStatus(item.update_time, item.date_is_estimate).status === "unknown"
);

  return (
    <main className="app-shell dashboard-shell">

      {/* Header */}

      <header className="app-header">
        <div className="header-brand">
          <div className="brand-symbol">
            <Sparkles size={22} />
          </div>

          <div className="brand-name">
            <h1>Auto Cleanup</h1>
          </div>

          <div className="header-divider" />

          <span className="header-description">
            ChatGPT workspace manager
          </span>
        </div>

        <button
          className="header-settings"
          onClick={openSettings}
          aria-label="Settings"
        >
          <Settings2 size={21} />
        </button>
      </header>

      {/* Inactivity policy */}

      <section className="policy-panel">

        <div className="policy-main">
          <span className="eyebrow">
            CLEANUP POLICY
          </span>

          <h2>
            {inactivityDays}
            <span> days</span>
          </h2>

          <p>
            Conversations and files become review
            candidates after this period.
          </p>
        </div>

        <div className="policy-illustration" aria-hidden="true">
          <div className="bubble bubble-back" />
          <div className="bubble bubble-front">
            <span />
            <span />
            <span />
          </div>
        </div>

        <div className="policy-bottom">
          <div className="policy-safety">
            <Shield size={21} />
            <span>Nothing is deleted automatically</span>
          </div>

          <span className="review-badge">
            <i />
            Review mode
          </span>
        </div>
      </section>

      {/* Conversation discovery */}

      <section className="content-section">

        <div className="section-title-row">
          <h2>Conversation discovery</h2>
          <span className="soft-badge">Read-only</span>
        </div>

        <div className="scanner-panel">

          <div className="scanner-icon">
            <Search size={23} />
          </div>

          <div className="scanner-description">
            <h3>Scan your ChatGPT workspace</h3>
            <p>
              Discover loaded conversation titles, links, and sidebar date-group estimates. No private API or session credentials are used.
            </p>
          </div>

          <button
            className="scan-button"
            onClick={scanChatGPT}
            disabled={scanning}
          >
            {scanning ? (
              <RefreshCw size={16} className="spin-icon" />
            ) : (
              <Play size={15} />
            )}

            {scanning ? "Scanning..." : "Scan conversations"}
          </button>

        </div>

        {error && (
          <div className="error-panel">
            <Info size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Discovery results */}

        <div className="section-title-row results-heading">
          <h2>Discovery results</h2>
          <span className="result-count">
            {conversations.length} found
          </span>
        </div>

        <div className="stats-grid">

          <div className="stat-panel">
            <div className="stat-icon">
              <MessageSquare size={22} />
            </div>

            <div>
              <strong>{conversations.length}</strong>
              <span>Conversations</span>
            </div>
          </div>

          <div className="stat-panel">
            <div className="stat-icon">
              <Clock3 size={22} />
            </div>

            <div>
              <strong>
                {conversations.filter(
                 item => item.update_time === null
                ).length}
              </strong>
              <span>Dates unknown</span>
            </div>
          </div>

        </div>

        {estimatedConversations.length > 0 && (
          <p className="last-scan">{estimatedConversations.length} conversations have approximate sidebar date groups. They are not marked eligible for cleanup.</p>
        )}

        {conversations.length === 0 ? (

          <div className="empty-panel">
            <div className="empty-illustration">
              <MessageSquare size={28} />
            </div>

            <h3>No conversations discovered yet</h3>

            <p>
              Open ChatGPT, wait for the sidebar to load,
              and scan again.
            </p>
          </div>

        ) : (

          <div className="conversation-list">
            {conversations.map(item => (
              <button
                className="conversation-item"
                key={item.id}
                onClick={() => openConversation(item.url)}
              >
                <div className="conversation-item-icon">
                  <MessageSquare size={17} />
                </div>

                <div className="conversation-item-content">
                  <strong>{item.title}</strong>
                  <span>
                    {item.update_time ? "Approximate sidebar date" : "Activity date unknown"} · ID: {item.id.slice(0, 8)}
                  </span>
                </div>

                <ExternalLink size={16} />
              </button>
            ))}
          </div>

        )}

        {lastScan && (
          <p className="last-scan">
            Last scanned: {new Date(lastScan).toLocaleString()}
          </p>
        )}

      </section>

      {/* File discovery */}

      <section className="content-section file-section">

        <div className="section-title-row">
          <h2>File discovery</h2>
          <span className="soft-badge">Phase 3</span>
        </div>

        <div className="file-panel">

          <div className="file-icon">
            <FileText size={23} />
          </div>

          <div>
            <h3>Uploaded files</h3>
            <p>File scanning not implemented yet.</p>
          </div>

        </div>

      </section>

      {/* Footer */}

      <footer className="app-footer">
        <span>Phase 2 · Read-only discovery</span>
        <span>v0.2.0</span>
      </footer>

    </main>
  );
}
