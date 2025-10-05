import { Request, Response } from "express";
import { logger } from "../utils/logger";
import { Email, EmailCategory } from "../types/index";
import EmailSyncService from "../services/emailSyncService";
import { ElasticsearchService } from "../services/elasticsearchService";
import NotificationService from "../services/notificationService";

export interface EmailQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: EmailCategory;
  folder?: string;
  account?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: "date" | "subject" | "from";
  sortOrder?: "asc" | "desc";
}

export interface EmailResponse {
  success: boolean;
  data?: Email[];
  email?: Email;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  message?: string;
  error?: string;
}

class EmailController {
  private emailSyncService: EmailSyncService;
  private elasticsearchService: ElasticsearchService;
  private notificationService: NotificationService;

  constructor() {
    this.emailSyncService = new EmailSyncService();
    this.elasticsearchService = new ElasticsearchService();
    this.notificationService = new NotificationService();
  }

  /**
   * GET /api/emails - Get emails with filtering and pagination
   */
  async getEmails(req: Request, res: Response): Promise<void> {
    try {
      const query: EmailQuery = {
        page: parseInt(req.query.page as string) || 1,
        limit: Math.min(parseInt(req.query.limit as string) || 50, 100),
        search: req.query.search as string,
        category: req.query.category as EmailCategory,
        folder: req.query.folder as string,
        account: req.query.account as string,
        dateFrom: req.query.dateFrom as string,
        dateTo: req.query.dateTo as string,
        sortBy: (req.query.sortBy as "date" | "subject" | "from") || "date",
        sortOrder: (req.query.sortOrder as "asc" | "desc") || "desc",
      };

      logger.info(`📧 Getting emails with query:`, query);

      // Search emails
      const searchQuery: any = {
        query: query.search,
        accountId: query.account,
        folder: query.folder,
        category: query.category,
        limit: query.limit,
        offset: (query.page! - 1) * query.limit!,
      };

      if (query.dateFrom) {
        searchQuery.from = new Date(query.dateFrom);
      }

      if (query.dateTo) {
        searchQuery.to = new Date(query.dateTo);
      }

      const searchResult = await this.elasticsearchService.searchEmails(
        searchQuery
      );

      const response: EmailResponse = {
        success: true,
        data: searchResult.emails,
        pagination: {
          page: query.page!,
          limit: query.limit!,
          total: searchResult.total,
          totalPages: Math.ceil(searchResult.total / query.limit!),
        },
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get emails:", error);

      const response: EmailResponse = {
        success: false,
        error: error instanceof Error ? error.message : "Failed to get emails",
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/emails/:id - Get specific email by ID
   */
  async getEmailById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      logger.info(`📧 Getting email by ID: ${id}`);

      const email = await this.elasticsearchService.getEmailById(id);

      if (!email) {
        const response: EmailResponse = {
          success: false,
          error: "Email not found",
        };
        res.status(404).json(response);
        return;
      }

      const response: EmailResponse = {
        success: true,
        email,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get email by ID:", error);

      const response: EmailResponse = {
        success: false,
        error: error instanceof Error ? error.message : "Failed to get email",
      };

      res.status(500).json(response);
    }
  }

  /**
   * PUT /api/emails/:id/category - Update email category
   */
  async updateEmailCategory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { category, confidence } = req.body;

      if (!Object.values(EmailCategory).includes(category)) {
        const response: EmailResponse = {
          success: false,
          error: "Invalid category",
        };
        res.status(400).json(response);
        return;
      }

      logger.info(`📧 Updating email category: ${id} -> ${category}`);

      // Get the current email
      const email = await this.elasticsearchService.getEmailById(id);
      if (!email) {
        const response: EmailResponse = {
          success: false,
          error: "Email not found",
        };
        res.status(404).json(response);
        return;
      }

      // Update the email category
      const updatedEmail = {
        ...email,
        category: category as EmailCategory,
        confidence: confidence || email.confidence,
        updatedAt: new Date(),
      };

      await this.elasticsearchService.updateEmail(id, updatedEmail);

      // Send notifications if category is significant
      if (
        category === EmailCategory.INTERESTED ||
        category === EmailCategory.MEETING_BOOKED
      ) {
        try {
          await this.notificationService.notifyEmailCategorized(
            updatedEmail,
            category as EmailCategory,
            confidence
          );
        } catch (notificationError) {
          logger.warn("Failed to send notifications:", notificationError);
        }
      }

      const response: EmailResponse = {
        success: true,
        email: updatedEmail,
        message: "Email category updated successfully",
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to update email category:", error);

      const response: EmailResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to update email category",
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/emails/sync - Trigger manual email sync
   */
  async triggerSync(req: Request, res: Response): Promise<void> {
    try {
      const { accountId } = req.body;

      logger.info(
        `📧 Triggering manual sync for account: ${accountId || "all"}`
      );

      if (accountId) {
        await this.emailSyncService.syncAccount(accountId);
      } else {
        await this.emailSyncService.syncAllAccounts();
      }

      const response: EmailResponse = {
        success: true,
        message: accountId
          ? `Sync triggered for account: ${accountId}`
          : "Sync triggered for all accounts",
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to trigger sync:", error);

      const response: EmailResponse = {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to trigger sync",
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/emails/stats - Get email statistics
   */
  async getEmailStats(req: Request, res: Response): Promise<void> {
    try {
      logger.info("📧 Getting email statistics");

      const stats = await this.elasticsearchService.getEmailStats();
      const syncStatus = await this.emailSyncService.getSyncStatus();

      const response = {
        success: true,
        data: {
          emails: stats,
          sync: syncStatus,
          notifications: this.notificationService.getStatus(),
        },
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get email stats:", error);

      const response = {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to get email stats",
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/emails/categories - Get available email categories
   */
  async getCategories(req: Request, res: Response): Promise<void> {
    try {
      const categories = Object.values(EmailCategory).map((category) => ({
        value: category,
        label: category
          .replace(/_/g, " ")
          .toLowerCase()
          .replace(/\b\w/g, (l) => l.toUpperCase()),
      }));

      const response = {
        success: true,
        data: categories,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get categories:", error);

      const response = {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to get categories",
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/emails/accounts - Get email accounts
   */
  async getAccounts(req: Request, res: Response): Promise<void> {
    try {
      logger.info("📧 Getting email accounts");

      const accounts = await this.elasticsearchService.getAllAccounts();

      const response = {
        success: true,
        data: accounts,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get accounts:", error);

      const response = {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to get accounts",
      };

      res.status(500).json(response);
    }
  }
}

export default EmailController;
