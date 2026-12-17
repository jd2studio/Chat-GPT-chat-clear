export interface CleanupSettings {
  inactivityDays: number;
  scope: "conversations" | "files" | "both";
  reviewBeforeDelete: boolean;
  protectProjects: boolean;
  protectPinned: boolean;
}

export const DEFAULT_SETTINGS: CleanupSettings = {
  inactivityDays: 90,
  scope: "both",
  reviewBeforeDelete: true,
  protectProjects: true,
  protectPinned: true,
};

export interface DiscoveredConversation {
  id: string;
  title: string;
  url: string;
  create_time: number | null;
  update_time: number | null;
  is_archived?: boolean;
}

export interface ConversationScanResult {
  success: boolean;
  conversations: DiscoveredConversation[];
  totalAvailable: number | null;
  truncated: boolean;
  scannedAt: number;
  error?: string;
}
