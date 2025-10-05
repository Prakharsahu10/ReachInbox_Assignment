import React from "react";
import {
  ArrowLeft,
  Reply,
  ReplyAll,
  Forward,
  Archive,
  Trash2,
  Star,
  Tag,
} from "lucide-react";
import {
  formatEmailDate,
  getEmailDisplayName,
  getCategoryColor,
  getCategoryDisplayName,
  formatFileSize,
} from "../utils/helpers";
import type { Email } from "../types";

interface EmailDetailProps {
  email: Email | null;
  onBack?: () => void;
}

const EmailDetail: React.FC<EmailDetailProps> = ({ email, onBack }) => {
  if (!email) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500 bg-white">
        <div className="text-center">
          <p className="text-lg font-medium">No email selected</p>
          <p className="text-sm">
            Select an email from the list to view its details
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {onBack && (
              <button
                onClick={onBack}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors lg:hidden"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div>
              <h1 className="text-lg font-semibold text-gray-900 truncate">
                {email.subject || "(No subject)"}
              </h1>
              <div className="flex items-center space-x-4 mt-1">
                <span className="text-sm text-gray-600">
                  From: {getEmailDisplayName(email.from)}
                </span>
                <time className="text-sm text-gray-500">
                  {formatEmailDate(email.date)}
                </time>
                {email.category && email.category !== "uncategorized" && (
                  <span
                    className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getCategoryColor(
                      email.category
                    )}`}
                  >
                    {getCategoryDisplayName(email.category)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-2">
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Reply className="h-4 w-4" />
            </button>
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <ReplyAll className="h-4 w-4" />
            </button>
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Forward className="h-4 w-4" />
            </button>
            <div className="w-px h-6 bg-gray-300 mx-2" />
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Archive className="h-4 w-4" />
            </button>
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Trash2 className="h-4 w-4" />
            </button>
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Star className="h-4 w-4" />
            </button>
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Tag className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Email Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6">
          {/* Email Headers */}
          <div className="mb-6 space-y-3">
            <div className="flex items-start space-x-4">
              <div className="flex-shrink-0 w-12 h-12 bg-primary-600 rounded-full flex items-center justify-center">
                <span className="text-white font-medium">
                  {getEmailDisplayName(email.from).charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">
                      {getEmailDisplayName(email.from)}
                    </p>
                    <p className="text-sm text-gray-600">{email.from.email}</p>
                  </div>
                  <time className="text-sm text-gray-500" title={email.date}>
                    {new Date(email.date).toLocaleString()}
                  </time>
                </div>

                {/* Recipients */}
                <div className="mt-2 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">To: </span>
                    {email.to.map((recipient, index) => (
                      <span key={index}>
                        {getEmailDisplayName(recipient)}
                        {index < email.to.length - 1 && ", "}
                      </span>
                    ))}
                  </div>

                  {email.cc && email.cc.length > 0 && (
                    <div className="mt-1">
                      <span className="font-medium">CC: </span>
                      {email.cc.map((recipient, index) => (
                        <span key={index}>
                          {getEmailDisplayName(recipient)}
                          {index < (email.cc?.length || 0) - 1 && ", "}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Attachments */}
          {email.attachments && email.attachments.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3">
                Attachments ({email.attachments.length})
              </h3>
              <div className="space-y-2">
                {email.attachments.map((attachment, index) => (
                  <div
                    key={index}
                    className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    <div className="flex-shrink-0 w-8 h-8 bg-gray-300 rounded flex items-center justify-center">
                      <span className="text-xs font-medium text-gray-600">
                        📎
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {attachment.filename}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatFileSize(attachment.size)} •{" "}
                        {attachment.contentType}
                      </p>
                    </div>
                    <button className="flex-shrink-0 text-primary-600 hover:text-primary-700 text-sm font-medium">
                      Download
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Email Body */}
          <div className="prose max-w-none">
            {email.body.html ? (
              <div
                className="email-content"
                dangerouslySetInnerHTML={{ __html: email.body.html }}
              />
            ) : (
              <div className="whitespace-pre-wrap text-gray-900">
                {email.body.text || "This email has no content."}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button className="inline-flex items-center px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors">
              <Reply className="h-4 w-4 mr-2" />
              Reply
            </button>
            <button className="inline-flex items-center px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors">
              <ReplyAll className="h-4 w-4 mr-2" />
              Reply All
            </button>
            <button className="inline-flex items-center px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors">
              <Forward className="h-4 w-4 mr-2" />
              Forward
            </button>
          </div>

          <div className="text-xs text-gray-500">
            {!email.isRead && "Unread"} • {email.folder}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmailDetail;
