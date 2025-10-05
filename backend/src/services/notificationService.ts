import { EventEmitter } from "events";
import SlackService from "./slackService";
import WebhookService from "./webhookService";
import { logger } from "../utils/logger";
import { Email, EmailCategory } from "../types/index";

export interface NotificationResult {
  slack: {
    success: boolean;
    error?: string;
  };
  webhook: {
    success: boolean;
    statusCode: number;
    error?: string;
  };
}

class NotificationService extends EventEmitter {
  private slackService: SlackService;
  private webhookService: WebhookService;
  private enabled: boolean;

  constructor() {
    super();
    this.slackService = new SlackService();
    this.webhookService = new WebhookService();
    this.enabled = true;

    logger.info("📢 Notification service initialized");
  }

  /**
   * Send notifications for interested email
   */
  async notifyInterestedEmail(
    email: Email,
    confidence?: number
  ): Promise<NotificationResult> {
    logger.info(`📢 Sending interested email notifications: ${email.subject}`);

    const result: NotificationResult = {
      slack: { success: false },
      webhook: { success: false, statusCode: 0 },
    };

    if (!this.enabled) {
      logger.debug("Notifications disabled");
      return result;
    }

    // Send Slack notification
    try {
      const slackSuccess = await this.slackService.notifyInterestedEmail(email);
      result.slack.success = slackSuccess;
    } catch (error) {
      result.slack.error =
        error instanceof Error ? error.message : "Unknown error";
      logger.error("Slack notification failed:", error);
    }

    // Send webhook notification
    try {
      const webhookResponse = await this.webhookService.notifyInterestedEmail(
        email,
        confidence
      );
      result.webhook = webhookResponse;
    } catch (error) {
      result.webhook.error =
        error instanceof Error ? error.message : "Unknown error";
      logger.error("Webhook notification failed:", error);
    }

    // Emit event for other services
    this.emit("notification:sent", {
      type: "interested",
      email: email,
      result,
    });

    return result;
  }

  /**
   * Send notifications for meeting booked email
   */
  async notifyMeetingBooked(
    email: Email,
    confidence?: number
  ): Promise<NotificationResult> {
    logger.info(`📢 Sending meeting booked notifications: ${email.subject}`);

    const result: NotificationResult = {
      slack: { success: false },
      webhook: { success: false, statusCode: 0 },
    };

    if (!this.enabled) {
      logger.debug("Notifications disabled");
      return result;
    }

    // Send Slack notification
    try {
      const slackSuccess = await this.slackService.notifyMeetingBookedEmail(
        email
      );
      result.slack.success = slackSuccess;
    } catch (error) {
      result.slack.error =
        error instanceof Error ? error.message : "Unknown error";
      logger.error("Slack notification failed:", error);
    }

    // Send webhook notification
    try {
      const webhookResponse = await this.webhookService.notifyMeetingBooked(
        email,
        confidence
      );
      result.webhook = webhookResponse;
    } catch (error) {
      result.webhook.error =
        error instanceof Error ? error.message : "Unknown error";
      logger.error("Webhook notification failed:", error);
    }

    // Emit event for other services
    this.emit("notification:sent", {
      type: "meeting_booked",
      email: email,
      result,
    });

    return result;
  }

  /**
   * Send notifications for any categorized email
   */
  async notifyEmailCategorized(
    email: Email,
    category: EmailCategory,
    confidence?: number
  ): Promise<void> {
    // Only notify for specific categories
    switch (category) {
      case EmailCategory.INTERESTED:
        await this.notifyInterestedEmail(email, confidence);
        break;
      case EmailCategory.MEETING_BOOKED:
        await this.notifyMeetingBooked(email, confidence);
        break;
      default:
        // Send webhook only for other categories
        try {
          await this.webhookService.notifyEmailCategorized(
            email,
            category,
            confidence
          );
          logger.debug(`📢 Webhook sent for category: ${category}`);
        } catch (error) {
          logger.error("Webhook notification failed:", error);
        }
    }
  }

  /**
   * Send custom notification
   */
  async sendCustomNotification(
    slackText?: string,
    webhookEvent?: string,
    webhookData?: any
  ): Promise<NotificationResult> {
    const result: NotificationResult = {
      slack: { success: false },
      webhook: { success: false, statusCode: 0 },
    };

    if (!this.enabled) {
      logger.debug("Notifications disabled");
      return result;
    }

    // Send Slack notification if text provided
    if (slackText) {
      try {
        const slackSuccess = await this.slackService.sendCustomNotification(
          slackText
        );
        result.slack.success = slackSuccess;
      } catch (error) {
        result.slack.error =
          error instanceof Error ? error.message : "Unknown error";
        logger.error("Custom Slack notification failed:", error);
      }
    }

    // Send webhook if event and data provided
    if (webhookEvent && webhookData) {
      try {
        const webhookResponse = await this.webhookService.sendCustomWebhook(
          webhookEvent,
          webhookData
        );
        result.webhook = webhookResponse;
      } catch (error) {
        result.webhook.error =
          error instanceof Error ? error.message : "Unknown error";
        logger.error("Custom webhook notification failed:", error);
      }
    }

    return result;
  }

  /**
   * Test all notification channels
   */
  async testNotifications(): Promise<{
    slack: boolean;
    webhook: { success: boolean; statusCode: number; error?: string };
  }> {
    logger.info("📢 Testing notification channels...");

    const results = {
      slack: false,
      webhook: {
        success: false,
        statusCode: 0,
        error: undefined as string | undefined,
      },
    };

    // Test Slack
    try {
      results.slack = await this.slackService.testConnection();
    } catch (error) {
      logger.error("Slack test failed:", error);
    }

    // Test Webhook
    try {
      const webhookTest = await this.webhookService.testConnection();
      results.webhook = {
        success: webhookTest.success,
        statusCode: webhookTest.statusCode,
        error: webhookTest.error,
      };
    } catch (error) {
      logger.error("Webhook test failed:", error);
      results.webhook.error =
        error instanceof Error ? error.message : "Unknown error";
    }

    logger.info("📢 Notification test results:", results);
    return results;
  }

  /**
   * Get notification service status
   */
  getStatus(): {
    enabled: boolean;
    slack: { enabled: boolean; configured: boolean };
    webhook: { enabled: boolean; configured: boolean; url: string };
  } {
    return {
      enabled: this.enabled,
      slack: this.slackService.getStatus(),
      webhook: this.webhookService.getStats(),
    };
  }

  /**
   * Enable/disable notifications
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    logger.info(`📢 Notifications ${enabled ? "enabled" : "disabled"}`);
  }
}

export default NotificationService;
