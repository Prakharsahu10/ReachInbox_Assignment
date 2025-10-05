import { Email, EmailAccount, EmailCategory } from "../types";
import { ElasticsearchService } from "../services/elasticsearchService";
import { logger } from "../utils/logger";
import { generateId } from "../utils/helpers";

export class EmailModel {
  private elasticsearchService: ElasticsearchService;

  constructor() {
    this.elasticsearchService = new ElasticsearchService();
  }

  /**
   * Create a new email
   */
  async create(
    emailData: Omit<Email, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<Email> {
    try {
      const email: Email = {
        ...emailData,
        id: emailData.id || generateId(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await this.elasticsearchService.indexEmail(email);
      logger.debug(`📧 Created email: ${email.subject}`);

      return email;
    } catch (error) {
      logger.error("Failed to create email:", error);
      throw error;
    }
  }

  /**
   * Create multiple emails in bulk
   */
  async createBulk(
    emailsData: (Omit<Email, "id" | "createdAt" | "updatedAt"> & {
      id?: string;
    })[]
  ): Promise<Email[]> {
    try {
      const emails: Email[] = emailsData.map((emailData) => ({
        ...emailData,
        id: emailData.id || generateId(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      await this.elasticsearchService.bulkIndexEmails(emails);
      logger.info(`📧 Created ${emails.length} emails in bulk`);

      return emails;
    } catch (error) {
      logger.error("Failed to create emails in bulk:", error);
      throw error;
    }
  }

  /**
   * Find email by ID
   */
  async findById(id: string): Promise<Email | null> {
    try {
      return await this.elasticsearchService.getEmailById(id);
    } catch (error) {
      logger.error(`Failed to find email by ID ${id}:`, error);
      throw error;
    }
  }

  /**
   * Update email
   */
  async update(id: string, updates: Partial<Email>): Promise<Email | null> {
    try {
      await this.elasticsearchService.updateEmail(id, {
        ...updates,
        updatedAt: new Date(),
      });

      // Return updated email
      return await this.findById(id);
    } catch (error) {
      logger.error(`Failed to update email ${id}:`, error);
      throw error;
    }
  }

  /**
   * Update email category
   */
  async updateCategory(
    id: string,
    category: EmailCategory,
    confidence?: number
  ): Promise<Email | null> {
    try {
      return await this.update(id, {
        category,
        confidence: confidence || 0,
        updatedAt: new Date(),
      });
    } catch (error) {
      logger.error(`Failed to update email category ${id}:`, error);
      throw error;
    }
  }

  /**
   * Add suggested reply to email
   */
  async addSuggestedReply(id: string, reply: string): Promise<Email | null> {
    try {
      return await this.update(id, {
        suggestedReply: reply,
        updatedAt: new Date(),
      });
    } catch (error) {
      logger.error(`Failed to add suggested reply to email ${id}:`, error);
      throw error;
    }
  }

  /**
   * Delete email
   */
  async delete(id: string): Promise<void> {
    try {
      await this.elasticsearchService.deleteEmail(id);
      logger.debug(`🗑️ Deleted email: ${id}`);
    } catch (error) {
      logger.error(`Failed to delete email ${id}:`, error);
      throw error;
    }
  }

  /**
   * Search emails
   */
  async search(query: any): Promise<any> {
    try {
      return await this.elasticsearchService.searchEmails(query);
    } catch (error) {
      logger.error("Failed to search emails:", error);
      throw error;
    }
  }

  /**
   * Get emails by account and folder
   */
  async findByAccountAndFolder(
    accountId: string,
    folder: string
  ): Promise<Email[]> {
    try {
      return await this.elasticsearchService.getEmailsByAccountAndFolder(
        accountId,
        folder
      );
    } catch (error) {
      logger.error(
        `Failed to get emails for account ${accountId} and folder ${folder}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Get emails by category
   */
  async findByCategory(
    category: EmailCategory,
    accountId?: string
  ): Promise<Email[]> {
    try {
      const searchQuery = {
        category,
        accountId,
        limit: 100,
      };

      const result = await this.elasticsearchService.searchEmails(searchQuery);
      return result.emails;
    } catch (error) {
      logger.error(`Failed to get emails by category ${category}:`, error);
      throw error;
    }
  }

  /**
   * Get recent emails (last N days)
   */
  async findRecent(days: number = 7, accountId?: string): Promise<Email[]> {
    try {
      const since = new Date();
      since.setDate(since.getDate() - days);

      const searchQuery = {
        from: since,
        accountId,
        limit: 100,
      };

      const result = await this.elasticsearchService.searchEmails(searchQuery);
      return result.emails;
    } catch (error) {
      logger.error(`Failed to get recent emails:`, error);
      throw error;
    }
  }

  /**
   * Get email statistics
   */
  async getStats(accountId?: string): Promise<any> {
    try {
      return await this.elasticsearchService.getEmailStats(accountId);
    } catch (error) {
      logger.error("Failed to get email statistics:", error);
      throw error;
    }
  }

  /**
   * Check if email exists by message ID and account
   */
  async existsByMessageId(
    messageId: string,
    accountId: string
  ): Promise<boolean> {
    try {
      const searchQuery = {
        query: `messageId:"${messageId}" AND accountId:"${accountId}"`,
        limit: 1,
      };

      const result = await this.elasticsearchService.searchEmails(searchQuery);
      return result.emails.length > 0;
    } catch (error) {
      logger.error(`Failed to check email existence:`, error);
      return false;
    }
  }

  /**
   * Mark emails as read/unread
   */
  async markAsRead(ids: string[], read: boolean = true): Promise<void> {
    try {
      const promises = ids.map((id) => {
        const flags = read ? ["\\Seen"] : [];
        return this.update(id, { flags });
      });

      await Promise.all(promises);
      logger.debug(
        `📧 Marked ${ids.length} emails as ${read ? "read" : "unread"}`
      );
    } catch (error) {
      logger.error("Failed to mark emails as read:", error);
      throw error;
    }
  }
}
