import axios from "axios";
import type { AxiosInstance, AxiosResponse } from "axios";
import type {
  Email,
  EmailAccount,
  EmailStats,
  SearchQuery,
  SearchResponse,
  ApiResponse,
  EmailCategory,
  NotificationSettings,
  EmailProvider,
} from "../types";

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api",
      timeout: 10000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        console.log(
          `Making ${config.method?.toUpperCase()} request to ${config.url}`
        );
        return config;
      },
      (error) => {
        console.error("Request error:", error);
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => {
        return response;
      },
      (error) => {
        console.error("Response error:", error);

        if (error.response?.status === 404) {
          throw new Error("Resource not found");
        } else if (error.response?.status === 500) {
          throw new Error("Server error. Please try again later.");
        } else if (
          error.code === "ECONNREFUSED" ||
          error.code === "ERR_NETWORK"
        ) {
          throw new Error(
            "Unable to connect to server. Please check if the backend is running."
          );
        }

        throw new Error(
          error.response?.data?.message ||
            error.message ||
            "An unexpected error occurred"
        );
      }
    );
  }

  // Email operations
  async getEmails(query: SearchQuery = {}): Promise<SearchResponse> {
    const response: AxiosResponse<SearchResponse> = await this.client.get(
      "/emails",
      {
        params: query,
      }
    );
    return response.data;
  }

  async getEmailById(id: string): Promise<Email> {
    const response: AxiosResponse<ApiResponse<Email>> = await this.client.get(
      `/emails/${id}`
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Failed to fetch email");
    }
    return response.data.data;
  }

  async updateEmailCategory(
    id: string,
    category: EmailCategory,
    confidence?: number
  ): Promise<Email> {
    const response: AxiosResponse<ApiResponse<Email>> = await this.client.put(
      `/emails/${id}/category`,
      {
        category,
        confidence,
      }
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(
        response.data.message || "Failed to update email category"
      );
    }
    return response.data.data;
  }

  async triggerSync(accountId?: string): Promise<void> {
    const response: AxiosResponse<ApiResponse> = await this.client.post(
      "/emails/sync",
      accountId ? { accountId } : {}
    );
    if (!response.data.success) {
      throw new Error(response.data.message || "Failed to trigger sync");
    }
  }

  async getEmailStats(): Promise<EmailStats> {
    const response: AxiosResponse<ApiResponse<EmailStats>> =
      await this.client.get("/emails/stats");
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Failed to fetch email stats");
    }
    return response.data.data;
  }

  async getCategories(): Promise<EmailCategory[]> {
    const response: AxiosResponse<ApiResponse<EmailCategory[]>> =
      await this.client.get("/emails/categories");
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Failed to fetch categories");
    }
    return response.data.data;
  }

  // Account operations
  async getAccounts(): Promise<EmailAccount[]> {
    const response: AxiosResponse<ApiResponse<EmailAccount[]>> =
      await this.client.get("/auth/accounts");
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Failed to fetch accounts");
    }
    return response.data.data;
  }

  async connectAccount(account: {
    email: string;
    password: string;
    provider: string;
    displayName?: string;
  }): Promise<EmailAccount> {
    const response: AxiosResponse<ApiResponse<EmailAccount>> =
      await this.client.post("/auth/connect", account);
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Failed to connect account");
    }
    return response.data.data;
  }

  async testConnection(accountId: string): Promise<boolean> {
    const response: AxiosResponse<ApiResponse<{ success: boolean }>> =
      await this.client.post(`/auth/test/${accountId}`);
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Failed to test connection");
    }
    return response.data.data.success;
  }

  async getProviders(): Promise<EmailProvider[]> {
    const response: AxiosResponse<ApiResponse<EmailProvider[]>> =
      await this.client.get("/auth/providers");
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Failed to fetch providers");
    }
    return response.data.data;
  }

  // Notification operations
  async getNotificationSettings(): Promise<NotificationSettings> {
    const response: AxiosResponse<ApiResponse<NotificationSettings>> =
      await this.client.get("/notifications/settings");
    if (!response.data.success || !response.data.data) {
      throw new Error(
        response.data.message || "Failed to fetch notification settings"
      );
    }
    return response.data.data;
  }

  async updateNotificationSettings(
    settings: Partial<NotificationSettings>
  ): Promise<NotificationSettings> {
    const response: AxiosResponse<ApiResponse<NotificationSettings>> =
      await this.client.put("/notifications/settings", settings);
    if (!response.data.success || !response.data.data) {
      throw new Error(
        response.data.message || "Failed to update notification settings"
      );
    }
    return response.data.data;
  }

  async testNotifications(): Promise<void> {
    const response: AxiosResponse<ApiResponse> = await this.client.post(
      "/notifications/test"
    );
    if (!response.data.success) {
      throw new Error(response.data.message || "Failed to test notifications");
    }
  }

  async sendSlackMessage(message: string, channel?: string): Promise<void> {
    const response: AxiosResponse<ApiResponse> = await this.client.post(
      "/notifications/slack",
      {
        message,
        channel,
      }
    );
    if (!response.data.success) {
      throw new Error(response.data.message || "Failed to send Slack message");
    }
  }

  async sendWebhook(data: Record<string, unknown>): Promise<void> {
    const response: AxiosResponse<ApiResponse> = await this.client.post(
      "/notifications/webhook",
      data
    );
    if (!response.data.success) {
      throw new Error(response.data.message || "Failed to send webhook");
    }
  }

  // Health check
  async healthCheck(): Promise<Record<string, unknown>> {
    const response: AxiosResponse = await this.client.get("/health");
    return response.data;
  }
}

export const apiClient = new ApiClient();
export default apiClient;
