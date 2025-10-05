import { EventEmitter } from "events";
import AIService from "./aiService";
import { EmailModel } from "../models/Email";
import { Email, EmailCategory, AICategorizationResponse } from "../types";
import { logger } from "../utils/logger";

export class EmailProcessingService extends EventEmitter {
  private aiService: AIService;
  private emailModel: EmailModel;
  private processingQueue: Email[] = [];
  private isProcessing = false;

  constructor() {
    super();
    this.aiService = new AIService();
    this.emailModel = new EmailModel();
  }

  /**
   * Process a new email (categorize with AI)
   */
  async processEmail(email: Email): Promise<void> {
    try {
      logger.debug(`🔄 Processing email: ${email.subject}`);

      // Add to processing queue
      this.processingQueue.push(email);

      // Process queue if not already processing
      if (!this.isProcessing) {
        await this.processQueue();
      }
    } catch (error) {
      logger.error(`Failed to process email ${email.id}:`, error);
      this.emit("email:processing:error", email, error);
    }
  }

  /**
   * Process the email queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.processingQueue.length === 0) {
      return;
    }

    this.isProcessing = true;
    logger.info(`📧 Processing ${this.processingQueue.length} emails in queue`);

    try {
      while (this.processingQueue.length > 0) {
        const email = this.processingQueue.shift();
        if (email) {
          await this.processEmailWithAI(email);

          // Small delay to avoid overwhelming the AI service
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
    } catch (error) {
      logger.error("Error processing email queue:", error);
    } finally {
      this.isProcessing = false;

      // Check if more emails were added while processing
      if (this.processingQueue.length > 0) {
        setImmediate(() => this.processQueue());
      }
    }
  }

  /**
   * Process individual email with AI categorization
   */
  private async processEmailWithAI(email: Email): Promise<void> {
    try {
      // Skip if already categorized
      if (email.category && email.category !== EmailCategory.UNCATEGORIZED) {
        logger.debug(
          `📧 Email already categorized: ${email.id} -> ${email.category}`
        );
        return;
      }

      // Categorize with AI
      const categorization = await this.aiService.categorizeEmail(email);

      // Update email with categorization
      await this.emailModel.updateCategory(
        email.id,
        categorization.category,
        categorization.confidence
      );

      // Emit events based on category
      this.emitCategoryEvents(email, categorization);

      logger.debug(
        `🤖 Email categorized: ${email.subject} -> ${categorization.category} (confidence: ${categorization.confidence})`
      );

      this.emit("email:categorized", email, categorization);
    } catch (error) {
      logger.error(`Failed to categorize email ${email.id}:`, error);

      // Set as uncategorized if AI fails
      await this.emailModel.updateCategory(
        email.id,
        EmailCategory.UNCATEGORIZED,
        0.1
      );

      this.emit("email:categorization:error", email, error);
    }
  }

  /**
   * Emit specific events based on email category
   */
  private emitCategoryEvents(
    email: Email,
    categorization: AICategorizationResponse
  ): void {
    switch (categorization.category) {
      case EmailCategory.INTERESTED:
        this.emit("email:interested", email, categorization);
        logger.info(
          `🎯 Interested email detected: ${email.subject} from ${email.from.address}`
        );
        break;

      case EmailCategory.MEETING_BOOKED:
        this.emit("email:meeting_booked", email, categorization);
        logger.info(
          `📅 Meeting email detected: ${email.subject} from ${email.from.address}`
        );
        break;

      case EmailCategory.NOT_INTERESTED:
        this.emit("email:not_interested", email, categorization);
        logger.debug(
          `❌ Not interested email: ${email.subject} from ${email.from.address}`
        );
        break;

      case EmailCategory.SPAM:
        this.emit("email:spam", email, categorization);
        logger.warn(
          `🚫 Spam email detected: ${email.subject} from ${email.from.address}`
        );
        break;

      case EmailCategory.OUT_OF_OFFICE:
        this.emit("email:out_of_office", email, categorization);
        logger.debug(
          `🏖️ Out of office email: ${email.subject} from ${email.from.address}`
        );
        break;

      default:
        this.emit("email:uncategorized", email, categorization);
        break;
    }
  }

  /**
   * Reprocess emails with low confidence scores
   */
  async reprocessLowConfidenceEmails(threshold: number = 0.5): Promise<void> {
    try {
      logger.info(`🔄 Reprocessing emails with confidence below ${threshold}`);

      // Get emails with low confidence
      const searchResult = await this.emailModel.search({
        query: `confidence:[0 TO ${threshold}]`,
        limit: 100,
      });

      const lowConfidenceEmails = searchResult.emails;

      if (lowConfidenceEmails.length === 0) {
        logger.info("📧 No low confidence emails found");
        return;
      }

      logger.info(
        `📧 Found ${lowConfidenceEmails.length} low confidence emails to reprocess`
      );

      // Add to processing queue
      this.processingQueue.push(...lowConfidenceEmails);

      // Process queue
      await this.processQueue();

      logger.info("✅ Low confidence email reprocessing completed");
    } catch (error) {
      logger.error("Failed to reprocess low confidence emails:", error);
      throw error;
    }
  }

  /**
   * Bulk process emails by category
   */
  async bulkProcessByCategory(category: EmailCategory): Promise<void> {
    try {
      logger.info(`🔄 Bulk processing emails in category: ${category}`);

      const emails = await this.emailModel.findByCategory(category);

      if (emails.length === 0) {
        logger.info(`📧 No emails found in category: ${category}`);
        return;
      }

      logger.info(`📧 Found ${emails.length} emails in category: ${category}`);

      // Process with AI to verify categorization
      const categorizations = await this.aiService.categorizeEmails(emails);

      // Update emails with new categorizations
      const promises = emails.map(async (email) => {
        const newCategorization = categorizations.get(email.id);
        if (newCategorization && newCategorization.category !== category) {
          await this.emailModel.updateCategory(
            email.id,
            newCategorization.category,
            newCategorization.confidence
          );

          logger.info(
            `📧 Recategorized email ${email.id}: ${category} -> ${newCategorization.category}`
          );
        }
      });

      await Promise.allSettled(promises);

      logger.info(`✅ Bulk processing completed for category: ${category}`);
    } catch (error) {
      logger.error(`Failed to bulk process category ${category}:`, error);
      throw error;
    }
  }

  /**
   * Get processing statistics
   */
  async getProcessingStats(): Promise<any> {
    try {
      // Get overall email stats
      const emailStats = await this.emailModel.getStats();

      // Get category distribution
      const categoryStats = await Promise.all(
        Object.values(EmailCategory).map(async (category) => {
          const emails = await this.emailModel.findByCategory(category);
          return {
            category,
            count: emails.length,
          };
        })
      );

      return {
        total: emailStats.total,
        queueSize: this.processingQueue.length,
        isProcessing: this.isProcessing,
        categories: categoryStats,
        aiAvailable: this.aiService.isAvailable(),
      };
    } catch (error) {
      logger.error("Failed to get processing stats:", error);
      throw error;
    }
  }

  /**
   * Process all uncategorized emails
   */
  async processUncategorizedEmails(): Promise<void> {
    try {
      logger.info("🔄 Processing all uncategorized emails");

      const uncategorizedEmails = await this.emailModel.findByCategory(
        EmailCategory.UNCATEGORIZED
      );

      if (uncategorizedEmails.length === 0) {
        logger.info("📧 No uncategorized emails found");
        return;
      }

      logger.info(
        `📧 Found ${uncategorizedEmails.length} uncategorized emails`
      );

      // Add to processing queue
      this.processingQueue.push(...uncategorizedEmails);

      // Process queue
      await this.processQueue();

      logger.info("✅ Uncategorized email processing completed");
    } catch (error) {
      logger.error("Failed to process uncategorized emails:", error);
      throw error;
    }
  }

  /**
   * Clear processing queue
   */
  clearQueue(): void {
    this.processingQueue = [];
    logger.info("🗑️ Processing queue cleared");
  }

  /**
   * Get queue status
   */
  getQueueStatus(): { size: number; isProcessing: boolean } {
    return {
      size: this.processingQueue.length,
      isProcessing: this.isProcessing,
    };
  }
}

export default EmailProcessingService;
