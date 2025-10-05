import { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Sidebar from "./components/Sidebar";
import EmailList from "./components/EmailList";
import EmailDetail from "./components/EmailDetail";
import { apiClient } from "./services/api";
import type {
  EmailAccount,
  EmailStats,
  EmailCategory,
  AppState,
  Email,
} from "./types";

function App() {
  const [appState, setAppState] = useState<AppState>({
    selectedEmail: null,
    sidebarOpen: false,
    searchQuery: "",
    selectedCategory: "all",
    selectedAccount: "all",
  });

  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [stats, setStats] = useState<EmailStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load initial data
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Load accounts and stats in parallel
        const [accountsResponse, statsResponse] = await Promise.allSettled([
          apiClient.getAccounts(),
          apiClient.getEmailStats(),
        ]);

        if (accountsResponse.status === "fulfilled") {
          setAccounts(accountsResponse.value);
        } else {
          console.error("Failed to load accounts:", accountsResponse.reason);
        }

        if (statsResponse.status === "fulfilled") {
          setStats(statsResponse.value);
        } else {
          console.error("Failed to load stats:", statsResponse.reason);
        }
      } catch (err) {
        console.error("Failed to load initial data:", err);
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, []);

  const handleSidebarToggle = () => {
    setAppState((prev) => ({
      ...prev,
      sidebarOpen: !prev.sidebarOpen,
    }));
  };

  const handleCategorySelect = (category: EmailCategory | "all") => {
    setAppState((prev) => ({
      ...prev,
      selectedCategory: category,
      selectedEmail: null,
    }));
  };

  const handleAccountSelect = (accountId: string | "all") => {
    setAppState((prev) => ({
      ...prev,
      selectedAccount: accountId,
      selectedEmail: null,
    }));
  };

  const handleNewEmail = () => {
    // TODO: Implement compose functionality
    console.log("Compose new email");
  };

  const handleEmailSelect = (email: Email) => {
    setAppState((prev) => ({
      ...prev,
      selectedEmail: email,
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading ReachInbox...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Layout
          sidebarOpen={appState.sidebarOpen}
          onSidebarToggle={handleSidebarToggle}
        >
          <div className="flex h-[calc(100vh-4rem)]">
            {/* Sidebar */}
            <Sidebar
              isOpen={appState.sidebarOpen}
              accounts={accounts}
              stats={stats}
              selectedCategory={appState.selectedCategory}
              selectedAccount={appState.selectedAccount}
              onCategorySelect={handleCategorySelect}
              onAccountSelect={handleAccountSelect}
              onNewEmail={handleNewEmail}
            />

            {/* Main Content */}
            <div className="flex-1 lg:ml-64">
              <Routes>
                <Route
                  path="/"
                  element={
                    <div className="flex h-full">
                      {/* Email List */}
                      <div className="w-full lg:w-1/2 border-r border-gray-200">
                        <EmailList
                          selectedCategory={appState.selectedCategory}
                          selectedAccount={appState.selectedAccount}
                          selectedEmailId={appState.selectedEmail?.id}
                          onEmailSelect={handleEmailSelect}
                        />
                      </div>

                      {/* Email Detail */}
                      <div className="hidden lg:block lg:w-1/2">
                        {appState.selectedEmail ? (
                          <EmailDetail email={appState.selectedEmail} />
                        ) : (
                          <div className="h-full flex items-center justify-center text-gray-500">
                            <div className="text-center">
                              <p className="text-lg font-medium">
                                Select an email
                              </p>
                              <p className="text-sm">
                                Choose an email from the list to view its
                                details
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  }
                />
                <Route
                  path="/email/:id"
                  element={<EmailDetail email={appState.selectedEmail} />}
                />
              </Routes>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="fixed bottom-4 right-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg shadow-lg">
              <div className="flex items-center space-x-2">
                <span className="font-medium">Error:</span>
                <span>{error}</span>
                <button
                  onClick={() => setError(null)}
                  className="ml-2 text-red-500 hover:text-red-700"
                >
                  ×
                </button>
              </div>
            </div>
          )}
        </Layout>
      </div>
    </Router>
  );
}

export default App;
