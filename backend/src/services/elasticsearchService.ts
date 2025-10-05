import { Client } from "@elastic/elasticsearch";
import { elasticsearchConfig } from "../config/elasticsearch";
import { config } from "../config/env";
import { Email, SearchQuery, SearchResult, EmailAccount } from "../types";
import { logger } from "../utils/logger";
import { generateId } from "../utils/helpers";

export class ElasticsearchService {
  private client: Client;
  private emailsIndex: string;
  private accountsIndex: string;

  constructor() {
    this.client = elasticsearchConfig.getClient();
    this.emailsIndex = `${config.elasticsearch.indexPrefix}_emails`;
    this.accountsIndex = `${config.elasticsearch.indexPrefix}_accounts`;
  }

  /**
   * Index a new email
   */
  async indexEmail(email: Email): Promise<void> {
    try {
      await this.client.index({
        index: this.emailsIndex,
        id: email.id,
        body: {
          ...email,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      logger.debug(
        `📧 Indexed email: ${email.subject} from ${email.from.address}`
      );
    } catch (error) {
      logger.error("Failed to index email:", error);
      throw error;
    }
  }

  /**
   * Bulk index multiple emails
   */
  async bulkIndexEmails(emails: Email[]): Promise<void> {
    if (emails.length === 0) return;

    try {
      const body = emails.flatMap((email) => [
        { index: { _index: this.emailsIndex, _id: email.id } },
        {
          ...email,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const response = await this.client.bulk({ body });

      if (response.errors) {
        logger.warn("Some emails failed to index:", response.items);
      }

      logger.info(`📧 Bulk indexed ${emails.length} emails`);
    } catch (error) {
      logger.error("Failed to bulk index emails:", error);
      throw error;
    }
  }

  /**
   * Search emails with various filters
   */
  async searchEmails(query: SearchQuery): Promise<SearchResult> {
    try {
      const searchBody: any = {
        query: {
          bool: {
            must: [],
            filter: [],
          },
        },
        sort: [{ date: { order: "desc" } }],
        from: query.offset || 0,
        size: query.limit || 20,
      };

      // Text search
      if (query.query) {
        searchBody.query.bool.must.push({
          multi_match: {
            query: query.query,
            fields: [
              "subject^3",
              "body^2",
              "bodyText^2",
              "from.name",
              "from.address",
            ],
            type: "best_fields",
            fuzziness: "AUTO",
          },
        });
      }

      // Account filter
      if (query.accountId) {
        searchBody.query.bool.filter.push({
          term: { accountId: query.accountId },
        });
      }

      // Folder filter
      if (query.folder) {
        searchBody.query.bool.filter.push({
          term: { folder: query.folder },
        });
      }

      // Category filter
      if (query.category) {
        searchBody.query.bool.filter.push({
          term: { category: query.category },
        });
      }

      // Date range filter
      if (query.from || query.to) {
        const dateRange: any = {};
        if (query.from) dateRange.gte = query.from;
        if (query.to) dateRange.lte = query.to;

        searchBody.query.bool.filter.push({
          range: { date: dateRange },
        });
      }

      // If no specific query, match all
      if (
        searchBody.query.bool.must.length === 0 &&
        searchBody.query.bool.filter.length === 0
      ) {
        searchBody.query = { match_all: {} };
      }

      const response = await this.client.search({
        index: this.emailsIndex,
        body: searchBody,
      });

      const emails = response.hits.hits.map((hit: any) => ({
        ...hit._source,
        id: hit._id,
      })) as Email[];

      return {
        emails,
        total:
          typeof response.hits.total === "number"
            ? response.hits.total
            : response.hits.total?.value || 0,
        took: response.took || 0,
      };
    } catch (error) {
      logger.error("Failed to search emails:", error);
      throw error;
    }
  }

  /**
   * Get email by ID
   */
  async getEmailById(id: string): Promise<Email | null> {
    try {
      const response = await this.client.get({
        index: this.emailsIndex,
        id,
      });

      return {
        ...(response._source as Email),
        id: response._id,
      } as Email;
    } catch (error: any) {
      if (error.statusCode === 404) {
        return null;
      }
      logger.error("Failed to get email by ID:", error);
      throw error;
    }
  }

  /**
   * Update email (e.g., category, suggested reply)
   */
  async updateEmail(id: string, updates: Partial<Email>): Promise<void> {
    try {
      await this.client.update({
        index: this.emailsIndex,
        id,
        body: {
          doc: {
            ...updates,
            updatedAt: new Date(),
          },
        },
      });

      logger.debug(`📧 Updated email: ${id}`);
    } catch (error) {
      logger.error("Failed to update email:", error);
      throw error;
    }
  }

  /**
   * Delete email
   */
  async deleteEmail(id: string): Promise<void> {
    try {
      await this.client.delete({
        index: this.emailsIndex,
        id,
      });

      logger.debug(`🗑️ Deleted email: ${id}`);
    } catch (error) {
      logger.error("Failed to delete email:", error);
      throw error;
    }
  }

  /**
   * Get emails by account and folder
   */
  async getEmailsByAccountAndFolder(
    accountId: string,
    folder: string
  ): Promise<Email[]> {
    try {
      const response = await this.client.search({
        index: this.emailsIndex,
        body: {
          query: {
            bool: {
              filter: [{ term: { accountId } }, { term: { folder } }],
            },
          },
          sort: [{ date: { order: "desc" } }],
          size: 1000, // Adjust based on needs
        },
      });

      return response.hits.hits.map((hit: any) => ({
        ...hit._source,
        id: hit._id,
      })) as Email[];
    } catch (error) {
      logger.error("Failed to get emails by account and folder:", error);
      throw error;
    }
  }

  /**
   * Index email account
   */
  async indexAccount(account: EmailAccount): Promise<void> {
    try {
      await this.client.index({
        index: this.accountsIndex,
        id: account.id,
        body: {
          ...account,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      logger.debug(`👤 Indexed account: ${account.email}`);
    } catch (error) {
      logger.error("Failed to index account:", error);
      throw error;
    }
  }

  /**
   * Get all accounts
   */
  async getAllAccounts(): Promise<EmailAccount[]> {
    try {
      const response = await this.client.search({
        index: this.accountsIndex,
        body: {
          query: { match_all: {} },
          size: 100,
        },
      });

      return response.hits.hits.map((hit: any) => ({
        ...hit._source,
        id: hit._id,
      })) as EmailAccount[];
    } catch (error) {
      logger.error("Failed to get accounts:", error);
      throw error;
    }
  }

  /**
   * Get aggregated statistics
   */
  async getEmailStats(accountId?: string): Promise<any> {
    try {
      const searchBody: any = {
        size: 0,
        aggs: {
          by_category: {
            terms: { field: "category" },
          },
          by_folder: {
            terms: { field: "folder" },
          },
          by_account: {
            terms: { field: "accountId" },
          },
          emails_per_day: {
            date_histogram: {
              field: "date",
              calendar_interval: "day",
              format: "yyyy-MM-dd",
            },
          },
        },
      };

      if (accountId) {
        searchBody.query = {
          term: { accountId },
        };
      }

      const response = await this.client.search({
        index: this.emailsIndex,
        body: searchBody,
      });

      return {
        total:
          typeof response.hits.total === "number"
            ? response.hits.total
            : response.hits.total?.value || 0,
        aggregations: response.aggregations,
      };
    } catch (error) {
      logger.error("Failed to get email stats:", error);
      throw error;
    }
  }

  /**
   * Refresh indices
   */
  async refresh(): Promise<void> {
    try {
      await this.client.indices.refresh({
        index: [this.emailsIndex, this.accountsIndex],
      });
    } catch (error) {
      logger.error("Failed to refresh indices:", error);
      throw error;
    }
  }
}
