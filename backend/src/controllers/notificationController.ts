import { Request, Response } from "express";
import { logger } from "../utils/logger";
import NotificationService from "../services/notificationService";
import SlackService from "../services/slackService";
import WebhookService from "../services/webhookService";

export interface NotificationResponse {
  success: boolean;
  data?: any;
  message?: string;
  error?: string;
}

class NotificationController {
  private notificationService: NotificationService;
  private slackService: SlackService;
  private webhookService: WebhookService;

  constructor() {
    this.notificationService = new NotificationService();
    this.slackService = new SlackService();
    this.webhookService = new WebhookService();
  }

  /**
   * GET /api/notifications/status - Get notification service status
   */
  async getStatus(req: Request, res: Response): Promise<void> {
    try {
      logger.info("📢 Getting notification service status");

      const status = this.notificationService.getStatus();

      const response: NotificationResponse = {
        success: true,
        data: status,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get notification status:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to get notification status",
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/notifications/test - Test all notification channels
   */
  async testNotifications(req: Request, res: Response): Promise<void> {
    try {
      logger.info("📢 Testing notification channels");

      const testResults = await this.notificationService.testNotifications();

      const response: NotificationResponse = {
        success: true,
        data: testResults,
        message: "Notification test completed",
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to test notifications:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to test notifications",
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/notifications/slack/test - Test Slack connection
   */
  async testSlack(req: Request, res: Response): Promise<void> {
    try {
      logger.info("📢 Testing Slack connection");

      const slackStatus = this.slackService.getStatus();

      if (!slackStatus.configured) {
        const response: NotificationResponse = {
          success: false,
          error: "Slack is not configured",
        };
        res.status(400).json(response);
        return;
      }

      const testResult = await this.slackService.testConnection();

      const response: NotificationResponse = {
        success: testResult,
        data: { connected: testResult },
        message: testResult
          ? "Slack connection successful"
          : "Slack connection failed",
      };

      res.status(testResult ? 200 : 500).json(response);
    } catch (error) {
      logger.error("Failed to test Slack connection:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to test Slack connection",
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/notifications/webhook/test - Test webhook connection
   */
  async testWebhook(req: Request, res: Response): Promise<void> {
    try {
      logger.info("📢 Testing webhook connection");

      const webhookStats = this.webhookService.getStats();

      if (!webhookStats.configured) {
        const response: NotificationResponse = {
          success: false,
          error: "Webhook is not configured",
        };
        res.status(400).json(response);
        return;
      }

      const testResult = await this.webhookService.testConnection();

      const response: NotificationResponse = {
        success: testResult.success,
        data: {
          connected: testResult.success,
          statusCode: testResult.statusCode,
          response: testResult.response,
        },
        message: testResult.success
          ? "Webhook connection successful"
          : "Webhook connection failed",
        error: testResult.error,
      };

      res.status(testResult.success ? 200 : 500).json(response);
    } catch (error) {
      logger.error("Failed to test webhook connection:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to test webhook connection",
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/notifications/slack/send - Send custom Slack notification
   */
  async sendSlackMessage(req: Request, res: Response): Promise<void> {
    try {
      const { message } = req.body;

      if (!message) {
        const response: NotificationResponse = {
          success: false,
          error: "Message is required",
        };
        res.status(400).json(response);
        return;
      }

      logger.info("📢 Sending custom Slack notification");

      const success = await this.slackService.sendCustomNotification(message);

      const response: NotificationResponse = {
        success,
        message: success
          ? "Slack message sent successfully"
          : "Failed to send Slack message",
      };

      res.status(success ? 200 : 500).json(response);
    } catch (error) {
      logger.error("Failed to send Slack message:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to send Slack message",
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/notifications/webhook/send - Send custom webhook
   */
  async sendWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { event, data } = req.body;

      if (!event || !data) {
        const response: NotificationResponse = {
          success: false,
          error: "Event and data are required",
        };
        res.status(400).json(response);
        return;
      }

      logger.info(`📢 Sending custom webhook: ${event}`);

      const result = await this.webhookService.sendCustomWebhook(event, data);

      const response: NotificationResponse = {
        success: result.success,
        data: {
          statusCode: result.statusCode,
          response: result.response,
        },
        message: result.success
          ? "Webhook sent successfully"
          : "Failed to send webhook",
        error: result.error,
      };

      res.status(result.success ? 200 : 500).json(response);
    } catch (error) {
      logger.error("Failed to send webhook:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to send webhook",
      };

      res.status(500).json(response);
    }
  }

  /**
   * PUT /api/notifications/enable - Enable/disable notifications
   */
  async toggleNotifications(req: Request, res: Response): Promise<void> {
    try {
      const { enabled } = req.body;

      if (typeof enabled !== "boolean") {
        const response: NotificationResponse = {
          success: false,
          error: "Enabled must be a boolean value",
        };
        res.status(400).json(response);
        return;
      }

      logger.info(`📢 ${enabled ? "Enabling" : "Disabling"} notifications`);

      this.notificationService.setEnabled(enabled);

      const response: NotificationResponse = {
        success: true,
        message: `Notifications ${
          enabled ? "enabled" : "disabled"
        } successfully`,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to toggle notifications:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to toggle notifications",
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/notifications/config - Get notification configuration
   */
  async getConfig(req: Request, res: Response): Promise<void> {
    try {
      logger.info("📢 Getting notification configuration");

      const status = this.notificationService.getStatus();
      const slackStatus = this.slackService.getStatus();
      const webhookStats = this.webhookService.getStats();

      const config = {
        enabled: status.enabled,
        slack: {
          enabled: slackStatus.enabled,
          configured: slackStatus.configured,
          botToken: slackStatus.configured ? "****" : null,
          defaultChannel: slackStatus.configured ? "configured" : null,
        },
        webhook: {
          enabled: webhookStats.enabled,
          configured: webhookStats.configured,
          url: webhookStats.url
            ? webhookStats.url.replace(/\/\/.*@/, "//***@")
            : null,
        },
      };

      const response: NotificationResponse = {
        success: true,
        data: config,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get notification config:", error);

      const response: NotificationResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to get notification config",
      };

      res.status(500).json(response);
    }
  }
}

export default NotificationController;
