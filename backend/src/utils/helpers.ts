import crypto from "crypto";
import { EmailCategory } from "../types";

/**
 * Generate a unique ID
 */
export const generateId = (): string => {
  return crypto.randomUUID();
};

/**
 * Generate a hash for email content deduplication
 */
export const generateEmailHash = (
  messageId: string,
  accountId: string
): string => {
  return crypto
    .createHash("md5")
    .update(`${messageId}-${accountId}`)
    .digest("hex");
};

/**
 * Sanitize email content for safe storage and display
 */
export const sanitizeEmailContent = (content: string): string => {
  // Remove potential XSS vectors while preserving formatting
  return content
    .replace(/<script[^>]*>.*?<\/script>/gi, "")
    .replace(/<iframe[^>]*>.*?<\/iframe>/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+="[^"]*"/gi, "")
    .trim();
};

/**
 * Extract plain text from HTML content
 */
export const extractTextFromHtml = (html: string): string => {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

/**
 * Parse email address string
 */
export const parseEmailAddress = (
  addressString: string
): { name?: string; address: string } => {
  const match =
    addressString.match(/^(.*?)\s*<(.+?)>$/) || addressString.match(/^(.+)$/);

  if (!match) {
    return { address: addressString };
  }

  if (match[2]) {
    return {
      name: match[1].trim().replace(/"/g, ""),
      address: match[2].trim(),
    };
  }

  return { address: match[1].trim() };
};

/**
 * Validate email address format
 */
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Calculate date range for email fetching (last 30 days)
 */
export const getEmailDateRange = (): { since: Date; before: Date } => {
  const before = new Date();
  const since = new Date();
  since.setDate(since.getDate() - 30);

  return { since, before };
};

/**
 * Format date for IMAP search
 */
export const formatDateForImap = (date: Date): string => {
  return date.toISOString().split("T")[0];
};

/**
 * Retry mechanism for async operations
 */
export const retry = async <T>(
  fn: () => Promise<T>,
  retries: number = 3,
  delay: number = 1000
): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    if (retries > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      return retry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};

/**
 * Debounce function for rate limiting
 */
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): T => {
  let timeout: NodeJS.Timeout;

  return ((...args: any[]) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  }) as T;
};

/**
 * Get confidence level description
 */
export const getConfidenceDescription = (confidence: number): string => {
  if (confidence >= 0.9) return "Very High";
  if (confidence >= 0.7) return "High";
  if (confidence >= 0.5) return "Medium";
  if (confidence >= 0.3) return "Low";
  return "Very Low";
};

/**
 * Validate email category
 */
export const isValidEmailCategory = (
  category: string
): category is EmailCategory => {
  return Object.values(EmailCategory).includes(category as EmailCategory);
};

/**
 * Format file size in human readable format
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 B";

  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

/**
 * Truncate text to specified length
 */
export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + "...";
};

/**
 * Sleep for specified milliseconds
 */
export const sleep = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};
