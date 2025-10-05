import { Client } from "@elastic/elasticsearch";
import { config } from "./env";
import { logger } from "../utils/logger";

export class ElasticsearchConfig {
  private static instance: ElasticsearchConfig;
  private client: Client;

  private constructor() {
    this.client = new Client({
      node: config.elasticsearch.url,
      requestTimeout: 60000,
      pingTimeout: 3000,
      maxRetries: 3,
    });
  }

  public static getInstance(): ElasticsearchConfig {
    if (!ElasticsearchConfig.instance) {
      ElasticsearchConfig.instance = new ElasticsearchConfig();
    }
    return ElasticsearchConfig.instance;
  }

  public getClient(): Client {
    return this.client;
  }

  public async initialize(): Promise<void> {
    try {
      // Test connection
      await this.client.ping();
      logger.info("✅ Elasticsearch connection established");

      // Create indices if they don't exist
      await this.createIndices();

      logger.info("📊 Elasticsearch indices initialized");
    } catch (error) {
      logger.error("❌ Failed to connect to Elasticsearch:", error);
      throw error;
    }
  }

  private async createIndices(): Promise<void> {
    const emailsIndex = `${config.elasticsearch.indexPrefix}_emails`;
    const accountsIndex = `${config.elasticsearch.indexPrefix}_accounts`;

    // Create emails index
    try {
      const emailsExists = await this.client.indices.exists({
        index: emailsIndex,
      });

      if (!emailsExists) {
        await this.client.indices.create({
          index: emailsIndex,
          body: {
            settings: {
              number_of_shards: 1,
              number_of_replicas: 0,
              analysis: {
                analyzer: {
                  email_analyzer: {
                    type: "custom",
                    tokenizer: "standard",
                    filter: ["lowercase", "stop", "stemmer"],
                  },
                },
              },
            },
            mappings: {
              properties: {
                id: { type: "keyword" },
                messageId: { type: "keyword" },
                accountId: { type: "keyword" },
                from: {
                  type: "object",
                  properties: {
                    name: { type: "text" },
                    address: { type: "keyword" },
                  },
                },
                to: {
                  type: "nested",
                  properties: {
                    name: { type: "text" },
                    address: { type: "keyword" },
                  },
                },
                cc: {
                  type: "nested",
                  properties: {
                    name: { type: "text" },
                    address: { type: "keyword" },
                  },
                },
                bcc: {
                  type: "nested",
                  properties: {
                    name: { type: "text" },
                    address: { type: "keyword" },
                  },
                },
                subject: {
                  type: "text",
                  analyzer: "email_analyzer",
                  fields: {
                    keyword: { type: "keyword" },
                  },
                },
                body: {
                  type: "text",
                  analyzer: "email_analyzer",
                },
                bodyText: {
                  type: "text",
                  analyzer: "email_analyzer",
                },
                date: { type: "date" },
                folder: { type: "keyword" },
                flags: { type: "keyword" },
                attachments: {
                  type: "nested",
                  properties: {
                    filename: { type: "text" },
                    contentType: { type: "keyword" },
                    size: { type: "long" },
                    contentId: { type: "keyword" },
                  },
                },
                category: { type: "keyword" },
                confidence: { type: "float" },
                suggestedReply: { type: "text" },
                createdAt: { type: "date" },
                updatedAt: { type: "date" },
              },
            },
          },
        });
        logger.info(`📧 Created emails index: ${emailsIndex}`);
      }
    } catch (error) {
      logger.error("Failed to create emails index:", error);
    }

    // Create accounts index
    try {
      const accountsExists = await this.client.indices.exists({
        index: accountsIndex,
      });

      if (!accountsExists) {
        await this.client.indices.create({
          index: accountsIndex,
          body: {
            settings: {
              number_of_shards: 1,
              number_of_replicas: 0,
            },
            mappings: {
              properties: {
                id: { type: "keyword" },
                email: { type: "keyword" },
                host: { type: "keyword" },
                port: { type: "integer" },
                secure: { type: "boolean" },
                isActive: { type: "boolean" },
                lastSynced: { type: "date" },
                createdAt: { type: "date" },
                updatedAt: { type: "date" },
              },
            },
          },
        });
        logger.info(`👤 Created accounts index: ${accountsIndex}`);
      }
    } catch (error) {
      logger.error("Failed to create accounts index:", error);
    }
  }

  public async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.cluster.health();
      return response.status === "green" || response.status === "yellow";
    } catch (error) {
      logger.error("Elasticsearch health check failed:", error);
      return false;
    }
  }

  public async close(): Promise<void> {
    try {
      await this.client.close();
      logger.info("🔌 Elasticsearch connection closed");
    } catch (error) {
      logger.error("Error closing Elasticsearch connection:", error);
    }
  }
}

export const elasticsearchConfig = ElasticsearchConfig.getInstance();
