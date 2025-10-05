import { clsx, type ClassValue } from "clsx";
import {
  format,
  formatDistanceToNow,
  isToday,
  isYesterday,
  parseISO,
} from "date-fns";
import type { EmailCategory } from "../types";

// Utility function for combining class names
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

// Format email date for display
export function formatEmailDate(date: string): string {
  try {
    const parsedDate = parseISO(date);

    if (isToday(parsedDate)) {
      return format(parsedDate, "h:mm a");
    } else if (isYesterday(parsedDate)) {
      return "Yesterday";
    } else {
      return format(parsedDate, "MMM d");
    }
  } catch {
    return "Unknown";
  }
}

// Format relative time (e.g., "2 hours ago")
export function formatRelativeTime(date: string): string {
  try {
    const parsedDate = parseISO(date);
    return formatDistanceToNow(parsedDate, { addSuffix: true });
  } catch {
    return "Unknown time";
  }
}

// Get category display name
export function getCategoryDisplayName(category: EmailCategory): string {
  const categoryMap: Record<EmailCategory, string> = {
    interested: "Interested",
    "meeting-booked": "Meeting Booked",
    "not-interested": "Not Interested",
    spam: "Spam",
    "out-of-office": "Out of Office",
    uncategorized: "Uncategorized",
  };

  return categoryMap[category] || "Unknown";
}

// Get category color classes
export function getCategoryColor(category: EmailCategory): string {
  const colorMap: Record<EmailCategory, string> = {
    interested: "category-interested",
    "meeting-booked": "category-meeting-booked",
    "not-interested": "category-not-interested",
    spam: "category-spam",
    "out-of-office": "category-out-of-office",
    uncategorized: "category-uncategorized",
  };

  return colorMap[category] || "category-uncategorized";
}

// Truncate text with ellipsis
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

// Extract plain text from HTML
export function stripHtml(html: string): string {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent || div.innerText || "";
}

// Get initials from name
export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

// Debounce function for search
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

// Format file size
export function formatFileSize(bytes: number): string {
  const sizes = ["Bytes", "KB", "MB", "GB"];
  if (bytes === 0) return "0 Bytes";
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + " " + sizes[i];
}

// Check if email is unread
export function isEmailUnread(email: { isRead: boolean }): boolean {
  return !email.isRead;
}

// Get display name for email address
export function getEmailDisplayName(email: {
  name?: string;
  email: string;
}): string {
  return email.name || email.email;
}

// Validate email address
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Generate random ID
export function generateId(): string {
  return Math.random().toString(36).substr(2, 9);
}
