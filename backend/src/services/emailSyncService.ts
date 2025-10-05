import { EventEmitter } from "events";
import ImapService from "./imapService";
import { ElasticsearchService } from "./elasticsearchService";
import EmailProcessingService from "./emailProcessingService";
import NotificationService from "./notificationService";
import { EmailModel } from "../models/Email";
import { AccountModel } from "../models/Account";
import { Email, EmailAccount } from "../types";
import { logger } from "../utils/logger";
import { config } from "../config/env";

export class EmailSyncService extends EventEmitter {
  private imapService: ImapService;
  private elasticsearchService: ElasticsearchService;
  private emailProcessingService: EmailProcessingService;
  private notificationService: NotificationService;
  private emailModel: EmailModel;
  private accountModel: AccountModel;
  private isInitialized = false;

  constructor() {
    super();
    this.imapService = new ImapService();
    this.elasticsearchService = new ElasticsearchService();
    this.emailProcessingService = new EmailProcessingService();
    this.notificationService = new NotificationService();
    this.emailModel = new EmailModel();
    this.accountModel = new AccountModel();

    this.setupEventListeners();
  }

  public async initialize(): Promise<void> {
    try {
      logger.info("🔄 Initializing Email Sync Service...");

      // Initialize accounts in database
      await this.initializeAccounts();

      // Set up IMAP event listeners
      this.setupImapEventListeners();

      // Set up AI processing event listeners
      this.setupAIProcessingEventListeners();

      this.isInitialized = true;
      this.emit("initialized");

      logger.info("✅ Email Sync Service initialized successfully");
    } catch (error) {
      logger.error("❌ Failed to initialize Email Sync Service:", error);
      throw error;
    }
  }

  private async initializeAccounts(): Promise<void> {
    for (const accountConfig of config.imap.accounts) {
      if (accountConfig.user && accountConfig.password) {
        const existingAccount = await this.accountModel.findByEmail(
          accountConfig.user
        );

        if (!existingAccount) {
          const account: EmailAccount = {
            id: accountConfig.id,
            email: accountConfig.user,
            host: accountConfig.host,
            port: accountConfig.port,
            secure: accountConfig.secure,
            password: accountConfig.password, // In production, this should be encrypted
            isActive: true,
          };

          await this.accountModel.create(account);
          logger.info(`👤 Created account: ${account.email}`);
        } else {
          logger.info(`👤 Account already exists: ${accountConfig.user}`);
        }
      }
    }
  }

  private setupEventListeners(): void {
    // Handle service initialization
    this.on("initialized", () => {
      logger.info("📧 Email Sync Service is ready");
    });

    // Handle sync completion
    this.on("sync:completed", (accountId: string, emailCount: number) => {
      logger.info(
        `📧 Sync completed for account ${accountId}: ${emailCount} emails processed`
      );
    });

    // Handle sync errors
    this.on("sync:error", (accountId: string, error: Error) => {
      logger.error(`❌ Sync error for account ${accountId}:`, error);
    });
  }

  private setupImapEventListeners(): void {
    // Handle new emails from IMAP
    this.imapService.on("email:received", async (email: Email) => {
      try {
        await this.processNewEmail(email);
      } catch (error) {
        logger.error("Failed to process new email:", error);
      }
    });

    // Handle account connection events
    this.imapService.on("account:connected", async (account: EmailAccount) => {
      logger.info(`✅ Account connected: ${account.email}`);
      await this.accountModel.updateLastSynced(account.id);
      this.emit("account:connected", account);
    });

    this.imapService.on("account:disconnected", (account: EmailAccount) => {
      logger.warn(`🔌 Account disconnected: ${account.email}`);
      this.emit("account:disconnected", account);
    });

    this.imapService.on(
      "account:error",
      (account: EmailAccount, error: Error) => {
        logger.error(`❌ Account error for ${account.email}:`, error);
        this.emit("account:error", account, error);
      }
    );

    this.imapService.on("account:failed", async (account: EmailAccount) => {
      logger.error(`❌ Account failed permanently: ${account.email}`);
      await this.accountModel.setActive(account.id, false);
      this.emit("account:failed", account);
    });
  }

  private setupAIProcessingEventListeners(): void {
    // Handle AI categorization events with notifications
    this.emailProcessingService.on(
      "email:interested",
      async (email: Email, categorization: any) => {
        logger.info(`🎯 Interested email detected: ${email.subject}`);

        // Send notifications
        try {
          await this.notificationService.notifyInterestedEmail(
            email,
            categorization.confidence
          );
          logger.info(
            `📢 Notifications sent for interested email: ${email.subject}`
          );
        } catch (error) {
          logger.error(
            `Failed to send notifications for interested email:`,
            error
          );
        }

        this.emit("email:interested", email, categorization);
      }
    );

    this.emailProcessingService.on(
      "email:meeting_booked",
      async (email: Email, categorization: any) => {
        logger.info(`📅 Meeting booked email detected: ${email.subject}`);

        // Send notifications
        try {
          await this.notificationService.notifyMeetingBooked(
            email,
            categorization.confidence
          );
          logger.info(
            `📢 Notifications sent for meeting booked: ${email.subject}`
          );
        } catch (error) {
          logger.error(
            `Failed to send notifications for meeting booked:`,
            error
          );
        }

        this.emit("email:meeting_booked", email, categorization);
      }
    );

    this.emailProcessingService.on(
      "email:spam",
      (email: Email, categorization: any) => {
        logger.warn(`🚫 Spam email detected: ${email.subject}`);
        this.emit("email:spam", email, categorization);
      }
    );

    this.emailProcessingService.on(
      "email:categorized",
      async (email: Email, categorization: any) => {
        logger.debug(
          `🤖 Email categorized: ${email.subject} -> ${categorization.category}`
        );

        // Send notifications for all categorized emails (webhooks)
        try {
          await this.notificationService.notifyEmailCategorized(
            email,
            categorization.category,
            categorization.confidence
          );
        } catch (error) {
          logger.error(`Failed to send categorization notifications:`, error);
        }

        this.emit("email:categorized", email, categorization);
      }
    );

    this.emailProcessingService.on(
      "email:categorization:error",
      (email: Email, error: Error) => {
        logger.error(`❌ Failed to categorize email ${email.id}:`, error);
        this.emit("email:categorization:error", email, error);
      }
    );
  }

  private async processNewEmail(email: Email): Promise<void> {
    try {
      // Check if email already exists to avoid duplicates
      const exists = await this.emailModel.existsByMessageId(
        email.messageId,
        email.accountId
      );

      if (exists) {
        logger.debug(`📧 Email already exists: ${email.messageId}`);
        return;
      }

      // Create email in database
      const createdEmail = await this.emailModel.create(email);

      // Process with AI for categorization
      await this.emailProcessingService.processEmail(createdEmail);

      // Emit event for further processing (notifications, etc.)
      this.emit("email:new", createdEmail);

      logger.debug(
        `📧 New email processed: ${createdEmail.subject} from ${createdEmail.from.address}`
      );
    } catch (error) {
      logger.error("Failed to process new email:", error);
      this.emit("email:error", email, error);
    }
  }

  /**
   * Manually trigger sync for specific account
   */
  public async syncAccount(accountId: string): Promise<void> {
    try {
      const account = await this.accountModel.findById(accountId);
      if (!account) {
        throw new Error(`Account ${accountId} not found`);
      }

      if (!account.isActive) {
        throw new Error(`Account ${accountId} is not active`);
      }

      logger.info(`🔄 Manual sync triggered for account: ${account.email}`);

      // Reconnect the account to fetch latest emails
      await this.imapService.reconnectAccount(accountId);

      // Update last synced time
      await this.accountModel.updateLastSynced(accountId);

      this.emit("sync:completed", accountId, 0); // We don't track count in manual sync
    } catch (error) {
      logger.error(`Failed to sync account ${accountId}:`, error);
      this.emit("sync:error", accountId, error as Error);
      throw error;
    }
  }

  /**
   * Sync all active accounts
   */
  public async syncAllAccounts(): Promise<void> {
    try {
      const activeAccounts = await this.accountModel.findActive();

      logger.info(`🔄 Syncing ${activeAccounts.length} active accounts`);

      const promises = activeAccounts.map((account) =>
        this.syncAccount(account.id).catch((error) => {
          logger.error(`Failed to sync account ${account.id}:`, error);
        })
      );

      await Promise.allSettled(promises);

      logger.info("✅ All accounts sync completed");
    } catch (error) {
      logger.error("Failed to sync all accounts:", error);
      throw error;
    }
  }

  /**
   * Get sync status for all accounts
   */
  public async getSyncStatus(): Promise<any> {
    try {
      const accounts = await this.accountModel.findAll();
      const imapStatus = this.imapService.getConnectionStatus();
      const aiProcessingStats =
        await this.emailProcessingService.getProcessingStats();
      const notificationStatus = this.notificationService.getStatus();

      const status = accounts.map((account) => ({
        id: account.id,
        email: account.email,
        isActive: account.isActive,
        lastSynced: account.lastSynced,
        connected: imapStatus[account.id] || false,
      }));

      return {
        initialized: this.isInitialized,
        accounts: status,
        totalAccounts: accounts.length,
        activeAccounts: accounts.filter((a) => a.isActive).length,
        connectedAccounts: Object.values(imapStatus).filter(Boolean).length,
        aiProcessing: aiProcessingStats,
        notifications: notificationStatus,
      };
    } catch (error) {
      logger.error("Failed to get sync status:", error);
      throw error;
    }
  }

  /**
   * Stop the sync service
   */
  public async stop(): Promise<void> {
    try {
      logger.info("🛑 Stopping Email Sync Service...");

      await this.imapService.disconnect();
      this.removeAllListeners();

      this.isInitialized = false;

      logger.info("✅ Email Sync Service stopped");
    } catch (error) {
      logger.error("Failed to stop Email Sync Service:", error);
      throw error;
    }
  }

  /**
   * Force refresh Elasticsearch indices
   */
  public async refreshIndices(): Promise<void> {
    try {
      await this.elasticsearchService.refresh();
      logger.info("✅ Elasticsearch indices refreshed");
    } catch (error) {
      logger.error("Failed to refresh indices:", error);
      throw error;
    }
  }

  /**
   * Process all uncategorized emails with AI
   */
  public async processUncategorizedEmails(): Promise<void> {
    try {
      await this.emailProcessingService.processUncategorizedEmails();
      logger.info("✅ Uncategorized emails processed");
    } catch (error) {
      logger.error("Failed to process uncategorized emails:", error);
      throw error;
    }
  }

  /**
   * Reprocess emails with low confidence scores
   */
  public async reprocessLowConfidenceEmails(
    threshold: number = 0.5
  ): Promise<void> {
    try {
      await this.emailProcessingService.reprocessLowConfidenceEmails(threshold);
      logger.info(
        `✅ Low confidence emails reprocessed (threshold: ${threshold})`
      );
    } catch (error) {
      logger.error("Failed to reprocess low confidence emails:", error);
      throw error;
    }
  }

  /**
   * Get AI processing queue status
   */
  public getAIProcessingStatus(): { size: number; isProcessing: boolean } {
    return this.emailProcessingService.getQueueStatus();
  }
}

export default EmailSyncService;
