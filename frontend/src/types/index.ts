// Email related types
export interface EmailAccount {
  id: string;
  email: string;
  provider: string;
  isActive: boolean;
  lastSync?: string;
  totalEmails?: number;
  unreadEmails?: number;
}

export interface Email {
  id: string;
  messageId: string;
  subject: string;
  from: {
    name?: string;
    email: string;
  };
  to: Array<{
    name?: string;
    email: string;
  }>;
  cc?: Array<{
    name?: string;
    email: string;
  }>;
  bcc?: Array<{
    name?: string;
    email: string;
  }>;
  date: string;
  body: {
    text?: string;
    html?: string;
  };
  folder: string;
  accountId: string;
  isRead: boolean;
  category?: EmailCategory;
  confidence?: number;
  attachments?: EmailAttachment[];
  flags?: string[];
}

export interface EmailAttachment {
  filename: string;
  contentType: string;
  size: number;
  cid?: string;
}

export type EmailCategory =
  | "interested"
  | "meeting-booked"
  | "not-interested"
  | "spam"
  | "out-of-office"
  | "uncategorized";

// Search and filter types
export interface SearchQuery {
  search?: string;
  category?: EmailCategory;
  folder?: string;
  account?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: "date" | "subject" | "from";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface SearchResponse {
  emails: Email[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface EmailStats {
  totalEmails: number;
  unreadEmails: number;
  categories: {
    [key in EmailCategory]: number;
  };
  accounts: {
    [accountId: string]: {
      email: string;
      total: number;
      unread: number;
    };
  };
  syncStatus: {
    lastSync: string;
    isActive: boolean;
    queueSize: number;
  };
}

// Notification types
export interface NotificationSettings {
  slack: {
    enabled: boolean;
    webhookUrl?: string;
    channel?: string;
  };
  webhook: {
    enabled: boolean;
    url?: string;
    secret?: string;
  };
  categories: EmailCategory[];
}

// Provider types
export interface EmailProvider {
  id: string;
  name: string;
  displayName: string;
  imapHost: string;
  imapPort: number;
  secure: boolean;
  authMethod: "password" | "oauth2";
  setupInstructions?: string;
}

// UI State types
export interface EmailListState {
  emails: Email[];
  loading: boolean;
  error: string | null;
  searchQuery: SearchQuery;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface AppState {
  selectedEmail: Email | null;
  sidebarOpen: boolean;
  searchQuery: string;
  selectedCategory: EmailCategory | "all";
  selectedAccount: string | "all";
}
