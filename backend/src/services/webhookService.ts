import axios from "axios";
import { config } from "../config/env";
import { logger } from "../utils/logger";
import { Email, EmailCategory } from "../types/index";

export interface WebhookPayload {
  event: string;
  timestamp: string;
  data: {
    email: EmailSummary;
    category: EmailCategory;
    confidence?: number;
  };
  metadata: {
    source: string;
    version: string;
  };
}

export interface EmailSummary {
  id: string;
  messageId: string;
  accountId: string;
  from: {
    name?: string;
    address: string;
  };
  subject: string;
  date: string;
  folder: string;
  category?: EmailCategory;
  confidence?: number;
}

export interface WebhookResponse {
  success: boolean;
  statusCode: number;
  response?: any;
  error?: string;
}

class WebhookService {
  private webhookUrl: string;
  private enabled: boolean;
  private timeout: number;
  private maxRetries: number;

  constructor() {
    this.webhookUrl = config.webhook.url;
    this.enabled = !!this.webhookUrl;
    this.timeout = 10000; // 10 seconds
    this.maxRetries = 3;

    if (!this.enabled) {
      logger.warn("🔗 Webhook service disabled - no webhook URL configured");
    } else {
      logger.info("🔗 Webhook service initialized");
    }
  }

  /**
   * Send webhook for interested email
   */
  async notifyInterestedEmail(
    email: Email,
    confidence?: number
  ): Promise<WebhookResponse> {
    return this.sendWebhook(
      "email.interested",
      email,
      EmailCategory.INTERESTED,
      confidence
    );
  }

  /**
   * Send webhook for meeting booked email
   */
  async notifyMeetingBooked(
    email: Email,
    confidence?: number
  ): Promise<WebhookResponse> {
    return this.sendWebhook(
      "email.meeting_booked",
      email,
      EmailCategory.MEETING_BOOKED,
      confidence
    );
  }

  /**
   * Send webhook for any categorized email
   */
  async notifyEmailCategorized(
    email: Email,
    category: EmailCategory,
    confidence?: number
  ): Promise<WebhookResponse> {
    return this.sendWebhook("email.categorized", email, category, confidence);
  }

  /**
   * Send custom webhook
   */
  async sendCustomWebhook(event: string, data: any): Promise<WebhookResponse> {
    if (!this.enabled) {
      logger.debug("Webhook skipped - service disabled");
      return {
        success: false,
        statusCode: 0,
        error: "Webhook service disabled",
      };
    }

    const payload = {
      event,
      timestamp: new Date().toISOString(),
      data,
      metadata: {
        source: "reachinbox-onebox",
        version: "1.0.0",
      },
    };

    return this.executeWebhook(payload);
  }

  /**
   * Send webhook with retry logic
   */
  private async sendWebhook(
    event: string,
    email: Email,
    category: EmailCategory,
    confidence?: number
  ): Promise<WebhookResponse> {
    if (!this.enabled) {
      logger.debug("Webhook skipped - service disabled");
      return {
        success: false,
        statusCode: 0,
        error: "Webhook service disabled",
      };
    }

    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      data: {
        email: this.createEmailSummary(email),
        category,
        confidence,
      },
      metadata: {
        source: "reachinbox-onebox",
        version: "1.0.0",
      },
    };

    return this.executeWebhook(payload);
  }

  /**
   * Execute webhook with retry logic
   */
  private async executeWebhook(payload: any): Promise<WebhookResponse> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await axios.post(this.webhookUrl, payload, {
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "ReachInbox-Onebox/1.0.0",
          },
          timeout: this.timeout,
        });

        logger.info(
          `🔗 Webhook sent successfully: ${payload.event} (attempt ${attempt})`
        );

        return {
          success: true,
          statusCode: response.status,
          response: response.data,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error("Unknown error");

        if (attempt < this.maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          logger.warn(
            `🔗 Webhook failed (attempt ${attempt}/${this.maxRetries}), retrying in ${delay}ms`
          );
          await this.sleep(delay);
        }
      }
    }

    logger.error(
      `🔗 Webhook failed after ${this.maxRetries} attempts:`,
      lastError
    );

    return {
      success: false,
      statusCode: 0,
      error: lastError?.message || "Unknown error",
    };
  }

  /**
   * Create email summary for webhook payload
   */
  private createEmailSummary(email: Email): EmailSummary {
    return {
      id: email.id,
      messageId: email.messageId,
      accountId: email.accountId,
      from: {
        name: email.from.name,
        address: email.from.address,
      },
      subject: email.subject,
      date: email.date.toISOString(),
      folder: email.folder,
      category: email.category,
      confidence: email.confidence,
    };
  }

  /**
   * Test webhook connection
   */
  async testConnection(): Promise<WebhookResponse> {
    if (!this.enabled) {
      return {
        success: false,
        statusCode: 0,
        error: "Webhook service disabled",
      };
    }

    const testPayload = {
      event: "test.connection",
      timestamp: new Date().toISOString(),
      data: {
        message: "Test webhook from ReachInbox Email Onebox",
      },
      metadata: {
        source: "reachinbox-onebox",
        version: "1.0.0",
      },
    };

    try {
      const response = await axios.post(this.webhookUrl, testPayload, {
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "ReachInbox-Onebox/1.0.0",
        },
        timeout: this.timeout,
      });

      return {
        success: true,
        statusCode: response.status,
        response: response.data,
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error("Unknown error");
      return {
        success: false,
        statusCode: 0,
        error: err.message,
      };
    }
  }

  /**
   * Get webhook statistics
   */
  getStats(): { enabled: boolean; url: string; configured: boolean } {
    return {
      enabled: this.enabled,
      url: this.enabled ? this.webhookUrl.replace(/\/\/.*@/, "//***@") : "", // Hide credentials
      configured: !!this.webhookUrl,
    };
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export default WebhookService;
