export interface EmailAccount {
  id: string;
  email: string;
  host: string;
  port: number;
  secure: boolean;
  password: string;
  isActive: boolean;
  lastSynced?: Date;
}

export interface Email {
  id: string;
  messageId: string;
  accountId: string;
  from: EmailAddress;
  to: EmailAddress[];
  cc?: EmailAddress[];
  bcc?: EmailAddress[];
  subject: string;
  body: string;
  bodyText?: string;
  date: Date;
  folder: string;
  flags: string[];
  attachments?: Attachment[];
  category?: EmailCategory;
  confidence?: number;
  suggestedReply?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailAddress {
  name?: string;
  address: string;
}

export interface Attachment {
  filename: string;
  contentType: string;
  size: number;
  contentId?: string;
}

export enum EmailCategory {
  INTERESTED = "interested",
  MEETING_BOOKED = "meeting_booked",
  NOT_INTERESTED = "not_interested",
  SPAM = "spam",
  OUT_OF_OFFICE = "out_of_office",
  UNCATEGORIZED = "uncategorized",
}

export interface SearchQuery {
  query?: string;
  accountId?: string;
  folder?: string;
  category?: EmailCategory;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  emails: Email[];
  total: number;
  took: number;
}

export interface AICategorizationRequest {
  subject: string;
  body: string;
  from: string;
}

export interface AICategorizationResponse {
  category: EmailCategory;
  confidence: number;
  reasoning?: string;
}

export interface SlackNotification {
  channel: string;
  text: string;
  email?: Email;
}

export interface WebhookPayload {
  event: string;
  email: Email;
  timestamp: Date;
}

export interface VectorDocument {
  id: string;
  content: string;
  metadata: Record<string, any>;
  embedding: number[];
}

export interface SuggestedReply {
  reply: string;
  confidence: number;
  context: string[];
}
