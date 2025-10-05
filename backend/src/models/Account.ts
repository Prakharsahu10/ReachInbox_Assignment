import { EmailAccount } from "../types";
import { ElasticsearchService } from "../services/elasticsearchService";
import { logger } from "../utils/logger";
import { generateId } from "../utils/helpers";

export class AccountModel {
  private elasticsearchService: ElasticsearchService;

  constructor() {
    this.elasticsearchService = new ElasticsearchService();
  }

  /**
   * Create a new account
   */
  async create(
    accountData: Omit<EmailAccount, "id"> & { id?: string }
  ): Promise<EmailAccount> {
    try {
      const account: EmailAccount = {
        ...accountData,
        id: accountData.id || generateId(),
      };

      await this.elasticsearchService.indexAccount(account);
      logger.debug(`👤 Created account: ${account.email}`);

      return account;
    } catch (error) {
      logger.error("Failed to create account:", error);
      throw error;
    }
  }

  /**
   * Get all accounts
   */
  async findAll(): Promise<EmailAccount[]> {
    try {
      return await this.elasticsearchService.getAllAccounts();
    } catch (error) {
      logger.error("Failed to get all accounts:", error);
      throw error;
    }
  }

  /**
   * Find account by ID
   */
  async findById(id: string): Promise<EmailAccount | null> {
    try {
      const accounts = await this.findAll();
      return accounts.find((account) => account.id === id) || null;
    } catch (error) {
      logger.error(`Failed to find account by ID ${id}:`, error);
      throw error;
    }
  }

  /**
   * Find account by email
   */
  async findByEmail(email: string): Promise<EmailAccount | null> {
    try {
      const accounts = await this.findAll();
      return accounts.find((account) => account.email === email) || null;
    } catch (error) {
      logger.error(`Failed to find account by email ${email}:`, error);
      throw error;
    }
  }

  /**
   * Update account
   */
  async update(
    id: string,
    updates: Partial<EmailAccount>
  ): Promise<EmailAccount | null> {
    try {
      const existingAccount = await this.findById(id);
      if (!existingAccount) {
        return null;
      }

      const updatedAccount: EmailAccount = {
        ...existingAccount,
        ...updates,
      };

      await this.elasticsearchService.indexAccount(updatedAccount);
      logger.debug(`👤 Updated account: ${id}`);

      return updatedAccount;
    } catch (error) {
      logger.error(`Failed to update account ${id}:`, error);
      throw error;
    }
  }

  /**
   * Update last sync time
   */
  async updateLastSynced(
    id: string,
    lastSynced: Date = new Date()
  ): Promise<EmailAccount | null> {
    try {
      return await this.update(id, { lastSynced });
    } catch (error) {
      logger.error(`Failed to update last synced for account ${id}:`, error);
      throw error;
    }
  }

  /**
   * Set account active/inactive
   */
  async setActive(id: string, isActive: boolean): Promise<EmailAccount | null> {
    try {
      return await this.update(id, { isActive });
    } catch (error) {
      logger.error(`Failed to set active status for account ${id}:`, error);
      throw error;
    }
  }

  /**
   * Delete account
   */
  async delete(id: string): Promise<void> {
    try {
      // Note: In a real implementation, you might want to also delete all emails for this account
      // For now, we'll just mark it as inactive
      await this.setActive(id, false);
      logger.debug(`🗑️ Deactivated account: ${id}`);
    } catch (error) {
      logger.error(`Failed to delete account ${id}:`, error);
      throw error;
    }
  }

  /**
   * Get active accounts
   */
  async findActive(): Promise<EmailAccount[]> {
    try {
      const accounts = await this.findAll();
      return accounts.filter((account) => account.isActive);
    } catch (error) {
      logger.error("Failed to get active accounts:", error);
      throw error;
    }
  }

  /**
   * Get accounts that need syncing (not synced recently)
   */
  async findNeedingSync(maxAge: number = 30): Promise<EmailAccount[]> {
    try {
      const accounts = await this.findActive();
      const cutoff = new Date();
      cutoff.setMinutes(cutoff.getMinutes() - maxAge);

      return accounts.filter(
        (account) => !account.lastSynced || account.lastSynced < cutoff
      );
    } catch (error) {
      logger.error("Failed to get accounts needing sync:", error);
      throw error;
    }
  }

  /**
   * Check if account exists
   */
  async exists(email: string): Promise<boolean> {
    try {
      const account = await this.findByEmail(email);
      return account !== null;
    } catch (error) {
      logger.error(`Failed to check if account exists: ${email}`, error);
      return false;
    }
  }

  /**
   * Get account statistics
   */
  async getStats(accountId: string): Promise<any> {
    try {
      // This would typically get email count, last sync time, etc.
      const account = await this.findById(accountId);
      if (!account) {
        return null;
      }

      const emailStats = await this.elasticsearchService.getEmailStats(
        accountId
      );

      return {
        account: {
          id: account.id,
          email: account.email,
          host: account.host,
          isActive: account.isActive,
          lastSynced: account.lastSynced,
        },
        emails: emailStats,
      };
    } catch (error) {
      logger.error(`Failed to get account stats for ${accountId}:`, error);
      throw error;
    }
  }
}
