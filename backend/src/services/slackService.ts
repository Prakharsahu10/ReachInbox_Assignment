import axios from "axios";
import { config } from "../config/env";
import { logger } from "../utils/logger";
import { Email } from "../types/index";

export interface SlackMessage {
  text: string;
  attachments?: SlackAttachment[];
  channel?: string;
  username?: string;
  icon_emoji?: string;
}

export interface SlackAttachment {
  color: string;
  title: string;
  text: string;
  fields: SlackField[];
  footer: string;
  ts: number;
}

export interface SlackField {
  title: string;
  value: string;
  short: boolean;
}

class SlackService {
  private botToken: string;
  private channelId: string;
  private enabled: boolean;

  constructor() {
    this.botToken = config.slack.botToken;
    this.channelId = config.slack.channelId;
    this.enabled = !!(this.botToken && this.channelId);

    if (!this.enabled) {
      logger.warn(
        "🔔 Slack service disabled - missing bot token or channel ID"
      );
    } else {
      logger.info("🔔 Slack service initialized");
    }
  }

  /**
   * Send notification for interested email
   */
  async notifyInterestedEmail(email: Email): Promise<boolean> {
    if (!this.enabled) {
      logger.debug("Slack notification skipped - service disabled");
      return false;
    }

    try {
      const message = this.createInterestedEmailMessage(email);
      await this.sendMessage(message);

      logger.info(
        `🔔 Slack notification sent for interested email: ${email.subject}`
      );
      return true;
    } catch (error) {
      logger.error("Failed to send Slack notification:", error);
      return false;
    }
  }

  /**
   * Send notification for meeting booked email
   */
  async notifyMeetingBookedEmail(email: Email): Promise<boolean> {
    if (!this.enabled) {
      logger.debug("Slack notification skipped - service disabled");
      return false;
    }

    try {
      const message = this.createMeetingBookedMessage(email);
      await this.sendMessage(message);

      logger.info(
        `🔔 Slack notification sent for meeting booked: ${email.subject}`
      );
      return true;
    } catch (error) {
      logger.error("Failed to send Slack notification:", error);
      return false;
    }
  }

  /**
   * Send custom notification
   */
  async sendCustomNotification(
    text: string,
    attachments?: SlackAttachment[]
  ): Promise<boolean> {
    if (!this.enabled) {
      logger.debug("Slack notification skipped - service disabled");
      return false;
    }

    try {
      const message: SlackMessage = {
        text,
        attachments,
        username: "ReachInbox Bot",
        icon_emoji: ":email:",
      };

      await this.sendMessage(message);
      logger.info("🔔 Custom Slack notification sent");
      return true;
    } catch (error) {
      logger.error("Failed to send custom Slack notification:", error);
      return false;
    }
  }

  /**
   * Create message for interested email
   */
  private createInterestedEmailMessage(email: Email): SlackMessage {
    const attachment: SlackAttachment = {
      color: "#28a745", // Green for interested
      title: `🎯 Interested Email Received`,
      text: email.subject,
      fields: [
        {
          title: "From",
          value: `${email.from.name || email.from.address}`,
          short: true,
        },
        {
          title: "Account",
          value: email.accountId,
          short: true,
        },
        {
          title: "Received",
          value: new Date(email.date).toLocaleString(),
          short: true,
        },
        {
          title: "Preview",
          value: email.bodyText
            ? email.bodyText.substring(0, 150) + "..."
            : "No preview available",
          short: false,
        },
      ],
      footer: "ReachInbox Email Onebox",
      ts: Math.floor(Date.now() / 1000),
    };

    return {
      text: "🎯 New interested lead detected!",
      attachments: [attachment],
      username: "ReachInbox Bot",
      icon_emoji: ":email:",
    };
  }

  /**
   * Create message for meeting booked email
   */
  private createMeetingBookedMessage(email: Email): SlackMessage {
    const attachment: SlackAttachment = {
      color: "#007bff", // Blue for meeting
      title: `📅 Meeting Booked`,
      text: email.subject,
      fields: [
        {
          title: "From",
          value: `${email.from.name || email.from.address}`,
          short: true,
        },
        {
          title: "Account",
          value: email.accountId,
          short: true,
        },
        {
          title: "Received",
          value: new Date(email.date).toLocaleString(),
          short: true,
        },
        {
          title: "Preview",
          value: email.bodyText
            ? email.bodyText.substring(0, 150) + "..."
            : "No preview available",
          short: false,
        },
      ],
      footer: "ReachInbox Email Onebox",
      ts: Math.floor(Date.now() / 1000),
    };

    return {
      text: "📅 Meeting successfully booked!",
      attachments: [attachment],
      username: "ReachInbox Bot",
      icon_emoji: ":calendar:",
    };
  }

  /**
   * Send message to Slack using Web API
   */
  private async sendMessage(message: SlackMessage): Promise<void> {
    try {
      const response = await axios.post(
        "https://slack.com/api/chat.postMessage",
        {
          channel: this.channelId,
          ...message,
        },
        {
          headers: {
            Authorization: `Bearer ${this.botToken}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.data.ok) {
        throw new Error(`Slack API error: ${response.data.error}`);
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        throw new Error(`Slack API request failed: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Test Slack connection
   */
  async testConnection(): Promise<boolean> {
    if (!this.enabled) {
      return false;
    }

    try {
      const response = await axios.post(
        "https://slack.com/api/auth.test",
        {},
        {
          headers: {
            Authorization: `Bearer ${this.botToken}`,
            "Content-Type": "application/json",
          },
        }
      );

      return response.data.ok;
    } catch (error) {
      logger.error("Slack connection test failed:", error);
      return false;
    }
  }

  /**
   * Get service status
   */
  getStatus(): { enabled: boolean; configured: boolean } {
    return {
      enabled: this.enabled,
      configured: !!(this.botToken && this.channelId),
    };
  }
}

export default SlackService;
