import dotenv from "dotenv";

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || "3000"),
    nodeEnv: process.env.NODE_ENV || "development",
  },

  elasticsearch: {
    url: process.env.ELASTICSEARCH_URL || "http://localhost:9200",
    indexPrefix: process.env.ELASTICSEARCH_INDEX_PREFIX || "reachinbox",
  },

  imap: {
    accounts: [
      {
        id: "account1",
        host: process.env.IMAP_HOST_1 || "",
        port: parseInt(process.env.IMAP_PORT_1 || "993"),
        secure: process.env.IMAP_SECURE_1 === "true",
        user: process.env.IMAP_USER_1 || "",
        password: process.env.IMAP_PASSWORD_1 || "",
      },
      {
        id: "account2",
        host: process.env.IMAP_HOST_2 || "",
        port: parseInt(process.env.IMAP_PORT_2 || "993"),
        secure: process.env.IMAP_SECURE_2 === "true",
        user: process.env.IMAP_USER_2 || "",
        password: process.env.IMAP_PASSWORD_2 || "",
      },
    ],
  },

  ai: {
    openaiApiKey: process.env.OPENAI_API_KEY || "",
    model: process.env.AI_MODEL || "gpt-4",
  },

  slack: {
    botToken: process.env.SLACK_BOT_TOKEN || "",
    channelId: process.env.SLACK_CHANNEL_ID || "",
  },

  webhook: {
    url: process.env.WEBHOOK_URL || "",
  },

  jwt: {
    secret: process.env.JWT_SECRET || "default-secret",
    expiry: process.env.JWT_EXPIRY || "24h",
  },

  logging: {
    level: process.env.LOG_LEVEL || "info",
  },

  vectorDb: {
    path: process.env.VECTOR_DB_PATH || "./vector_db",
  },
};

export const validateConfig = (): void => {
  const requiredEnvVars = [
    "ELASTICSEARCH_URL",
    "IMAP_HOST_1",
    "IMAP_USER_1",
    "IMAP_PASSWORD_1",
    "OPENAI_API_KEY",
  ];

  const missingVars = requiredEnvVars.filter(
    (varName) => !process.env[varName]
  );

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(", ")}`
    );
  }
};
