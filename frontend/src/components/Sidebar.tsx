import React from "react";
import {
  Inbox,
  Send,
  Archive,
  Trash2,
  Star,
  Tag,
  Users,
  BarChart3,
  Plus,
  Mail,
} from "lucide-react";
import { cn, getCategoryDisplayName, getCategoryColor } from "../utils/helpers";
import type { EmailCategory, EmailAccount, EmailStats } from "../types";

interface SidebarProps {
  isOpen: boolean;
  accounts: EmailAccount[];
  stats: EmailStats | null;
  selectedCategory: EmailCategory | "all";
  selectedAccount: string | "all";
  onCategorySelect: (category: EmailCategory | "all") => void;
  onAccountSelect: (accountId: string | "all") => void;
  onNewEmail: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  accounts,
  stats,
  selectedCategory,
  selectedAccount,
  onCategorySelect,
  onAccountSelect,
  onNewEmail,
}) => {
  const categories: EmailCategory[] = [
    "interested",
    "meeting-booked",
    "not-interested",
    "spam",
    "out-of-office",
    "uncategorized",
  ];

  return (
    <aside
      className={cn(
        "fixed top-16 left-0 z-40 w-64 h-[calc(100vh-4rem)] bg-white border-r border-gray-200 transition-transform duration-300 overflow-y-auto",
        isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
    >
      <div className="p-4">
        {/* Compose Button */}
        <button
          onClick={onNewEmail}
          className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-2 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2"
        >
          <Plus className="h-4 w-4" />
          <span>Compose</span>
        </button>

        {/* Main Navigation */}
        <nav className="mt-6">
          <div className="space-y-1">
            <SidebarItem
              icon={<Inbox className="h-5 w-5" />}
              label="All Emails"
              count={stats?.totalEmails}
              isActive={selectedCategory === "all"}
              onClick={() => onCategorySelect("all")}
            />
            <SidebarItem
              icon={<Mail className="h-5 w-5" />}
              label="Unread"
              count={stats?.unreadEmails}
              isActive={false}
              onClick={() => {}}
            />
            <SidebarItem
              icon={<Star className="h-5 w-5" />}
              label="Starred"
              isActive={false}
              onClick={() => {}}
            />
            <SidebarItem
              icon={<Send className="h-5 w-5" />}
              label="Sent"
              isActive={false}
              onClick={() => {}}
            />
            <SidebarItem
              icon={<Archive className="h-5 w-5" />}
              label="Archive"
              isActive={false}
              onClick={() => {}}
            />
            <SidebarItem
              icon={<Trash2 className="h-5 w-5" />}
              label="Trash"
              isActive={false}
              onClick={() => {}}
            />
          </div>
        </nav>

        {/* Categories */}
        <div className="mt-8">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Categories
          </h3>
          <div className="space-y-1">
            {categories.map((category) => (
              <SidebarItem
                key={category}
                icon={<Tag className="h-4 w-4" />}
                label={getCategoryDisplayName(category)}
                count={stats?.categories[category]}
                isActive={selectedCategory === category}
                onClick={() => onCategorySelect(category)}
                className={cn(
                  "text-sm",
                  selectedCategory === category && getCategoryColor(category)
                )}
              />
            ))}
          </div>
        </div>

        {/* Email Accounts */}
        <div className="mt-8">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Accounts
          </h3>
          <div className="space-y-1">
            <SidebarItem
              icon={<Users className="h-4 w-4" />}
              label="All Accounts"
              count={stats?.totalEmails}
              isActive={selectedAccount === "all"}
              onClick={() => onAccountSelect("all")}
              className="text-sm"
            />
            {accounts.map((account) => (
              <SidebarItem
                key={account.id}
                icon={
                  <div className="w-4 h-4 bg-primary-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-medium">
                      {account.email.charAt(0).toUpperCase()}
                    </span>
                  </div>
                }
                label={account.email}
                count={stats?.accounts[account.id]?.total}
                isActive={selectedAccount === account.id}
                onClick={() => onAccountSelect(account.id)}
                className="text-sm"
              />
            ))}
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div className="mt-8 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-2 mb-2">
              <BarChart3 className="h-4 w-4 text-gray-500" />
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Stats
              </span>
            </div>
            <div className="text-xs text-gray-600 space-y-1">
              <div className="flex justify-between">
                <span>Total:</span>
                <span className="font-medium">{stats.totalEmails}</span>
              </div>
              <div className="flex justify-between">
                <span>Unread:</span>
                <span className="font-medium">{stats.unreadEmails}</span>
              </div>
              <div className="flex justify-between">
                <span>Accounts:</span>
                <span className="font-medium">{accounts.length}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  count?: number;
  isActive: boolean;
  onClick: () => void;
  className?: string;
}

const SidebarItem: React.FC<SidebarItemProps> = ({
  icon,
  label,
  count,
  isActive,
  onClick,
  className,
}) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center justify-between px-3 py-2 text-left rounded-md transition-colors",
        isActive
          ? "bg-primary-50 text-primary-700 border border-primary-200"
          : "text-gray-700 hover:bg-gray-100",
        className
      )}
    >
      <div className="flex items-center space-x-3">
        <div
          className={cn(
            "flex-shrink-0",
            isActive ? "text-primary-600" : "text-gray-500"
          )}
        >
          {icon}
        </div>
        <span className="font-medium truncate">{label}</span>
      </div>
      {count !== undefined && count > 0 && (
        <span
          className={cn(
            "text-xs font-medium px-2 py-1 rounded-full",
            isActive
              ? "bg-primary-200 text-primary-800"
              : "bg-gray-200 text-gray-600"
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
};

export default Sidebar;
