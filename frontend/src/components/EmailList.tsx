import { useState, useEffect } from "react";
import { Mail, Search, RefreshCw, Filter } from "lucide-react";
import { apiClient } from "../services/api";
import {
  formatEmailDate,
  getEmailDisplayName,
  getCategoryColor,
  truncateText,
} from "../utils/helpers";
import type { Email, EmailCategory, SearchQuery } from "../types";

interface EmailListProps {
  selectedCategory: EmailCategory | "all";
  selectedAccount: string | "all";
  selectedEmailId?: string;
  onEmailSelect: (email: Email) => void;
}

const EmailList: React.FC<EmailListProps> = ({
  selectedCategory,
  selectedAccount,
  selectedEmailId,
  onEmailSelect,
}) => {
  const [emails, setEmails] = useState<Email[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const loadEmails = async () => {
    try {
      setLoading(true);
      setError(null);

      const query: SearchQuery = {
        page: 1,
        limit: 50,
        sortBy: "date",
        sortOrder: "desc",
      };

      if (selectedCategory !== "all") {
        query.category = selectedCategory;
      }

      if (selectedAccount !== "all") {
        query.account = selectedAccount;
      }

      if (searchQuery.trim()) {
        query.search = searchQuery.trim();
      }

      const response = await apiClient.getEmails(query);
      setEmails(response.emails);
    } catch (err) {
      console.error("Failed to load emails:", err);
      setError(err instanceof Error ? err.message : "Failed to load emails");
      setEmails([]);
    } finally {
      setLoading(false);
    }
  };

  // Load emails when filters change
  useEffect(() => {
    loadEmails();
  }, [selectedCategory, selectedAccount]);

  const handleRefresh = () => {
    loadEmails();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadEmails();
  };

  if (loading && emails.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-primary-600 mx-auto" />
          <p className="mt-2 text-gray-600">Loading emails...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {selectedCategory === "all" ? "All Emails" : selectedCategory}
          </h2>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Filter className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <input
            type="text"
            placeholder="Search emails..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </form>
      </div>

      {/* Email List */}
      <div className="flex-1 overflow-y-auto">
        {error ? (
          <div className="p-4 text-center text-red-600">
            <p>{error}</p>
            <button
              onClick={loadEmails}
              className="mt-2 text-primary-600 hover:text-primary-700 underline"
            >
              Try again
            </button>
          </div>
        ) : emails.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-500">
            <div className="text-center">
              <Mail className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium">No emails found</p>
              <p className="text-sm">
                Try adjusting your filters or search query
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {emails.map((email) => (
              <EmailListItem
                key={email.id}
                email={email}
                isSelected={email.id === selectedEmailId}
                onClick={() => onEmailSelect(email)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 text-sm text-gray-500">
        {emails.length} email{emails.length !== 1 ? "s" : ""}
      </div>
    </div>
  );
};

interface EmailListItemProps {
  email: Email;
  isSelected: boolean;
  onClick: () => void;
}

const EmailListItem: React.FC<EmailListItemProps> = ({
  email,
  isSelected,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`p-4 cursor-pointer transition-colors ${
        isSelected
          ? "bg-primary-50 border-r-2 border-primary-500"
          : "hover:bg-gray-50"
      }`}
    >
      <div className="flex items-start space-x-3">
        {/* Avatar */}
        <div className="flex-shrink-0 w-10 h-10 bg-primary-600 rounded-full flex items-center justify-center">
          <span className="text-white font-medium text-sm">
            {getEmailDisplayName(email.from).charAt(0).toUpperCase()}
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-900 truncate">
              {getEmailDisplayName(email.from)}
            </p>
            <div className="flex items-center space-x-2">
              {email.category && email.category !== "uncategorized" && (
                <span
                  className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getCategoryColor(
                    email.category
                  )}`}
                >
                  {email.category}
                </span>
              )}
              <time className="text-xs text-gray-500">
                {formatEmailDate(email.date)}
              </time>
            </div>
          </div>
          <h3 className="text-sm font-medium text-gray-900 mt-1 truncate">
            {email.subject || "(No subject)"}
          </h3>
          <p className="text-sm text-gray-600 mt-1 line-clamp-2">
            {truncateText(email.body.text || "", 120)}
          </p>
          <div className="flex items-center mt-2 space-x-4">
            {!email.isRead && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Unread
              </span>
            )}
            {email.attachments && email.attachments.length > 0 && (
              <span className="text-xs text-gray-500">
                📎 {email.attachments.length} attachment
                {email.attachments.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmailList;
