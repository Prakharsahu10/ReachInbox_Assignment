import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { config, validateConfig } from "./config/env";
import { elasticsearchConfig } from "./config/elasticsearch";
import EmailSyncService from "./services/emailSyncService";
import { logger } from "./utils/logger";
import { errorHandler, notFound, logRequests } from "./middleware/errorHandler";

// Import routes
import authRoutes from "./routes/auth";
import emailRoutes from "./routes/emails";
import notificationRoutes from "./routes/notifications";

class App {
  public app: express.Application;
  private emailSyncService: EmailSyncService;

  constructor() {
    this.app = express();
    this.emailSyncService = new EmailSyncService();
    this.validateEnvironment();
    this.initializeServices();
    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private validateEnvironment(): void {
    try {
      validateConfig();
      logger.info("Environment configuration validated successfully");
    } catch (error) {
      logger.error("Environment validation failed:", error);
      process.exit(1);
    }
  }

  private async initializeServices(): Promise<void> {
    try {
      // Initialize Elasticsearch (optional for demo)
      try {
        await elasticsearchConfig.initialize();
        logger.info("✅ Elasticsearch connected successfully");
      } catch (error) {
        logger.warn(
          "⚠️ Elasticsearch not available (optional for demo):",
          error
        );
      }

      // Initialize Email Sync Service (includes IMAP and AI processing)
      try {
        await this.emailSyncService.initialize();
        logger.info("✅ Email sync service initialized");
      } catch (error) {
        logger.warn(
          "⚠️ Email sync service failed to initialize (expected without real credentials):",
          error
        );
      }

      logger.info(
        "✅ Core services initialized (some services may be unavailable without external dependencies)"
      );
    } catch (error) {
      logger.error("❌ Critical service initialization failed:", error);
      // Don't exit - allow server to start for health checks and API testing
    }
  }

  private initializeMiddleware(): void {
    // Security middleware
    this.app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
          },
        },
      })
    );

    // CORS configuration
    this.app.use(
      cors({
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
      })
    );

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // limit each IP to 100 requests per windowMs
      message: {
        error: "Too many requests from this IP, please try again later.",
      },
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use("/api/", limiter);

    // Body parsing
    this.app.use(express.json({ limit: "10mb" }));
    this.app.use(express.urlencoded({ extended: true, limit: "10mb" }));

    // Logging
    if (config.server.nodeEnv === "development") {
      this.app.use(morgan("dev"));
    } else {
      this.app.use(morgan("combined"));
    }
    this.app.use(logRequests);

    // Health check endpoint
    this.app.get(
      "/health",
      async (req: express.Request, res: express.Response) => {
        try {
          const elasticsearchHealth = await elasticsearchConfig.healthCheck();
          const syncStatus = await this.emailSyncService.getSyncStatus();

          res.status(200).json({
            success: true,
            message: "ReachInbox Email Onebox API is running",
            timestamp: new Date().toISOString(),
            environment: config.server.nodeEnv,
            services: {
              elasticsearch: elasticsearchHealth ? "healthy" : "unhealthy",
              emailSync: syncStatus.initialized
                ? "initialized"
                : "not-initialized",
              aiProcessing: syncStatus.aiProcessing?.available
                ? "available"
                : "unavailable",
              notifications: {
                slack: syncStatus.notifications?.slack?.enabled
                  ? "enabled"
                  : "disabled",
                webhook: syncStatus.notifications?.webhook?.enabled
                  ? "enabled"
                  : "disabled",
              },
            },
            stats: {
              accounts: {
                total: syncStatus.totalAccounts || 0,
                active: syncStatus.activeAccounts || 0,
                connected: syncStatus.connectedAccounts || 0,
              },
              emails: syncStatus.aiProcessing?.totalProcessed || 0,
              processingQueue: syncStatus.aiProcessing?.queueSize || 0,
            },
          });
        } catch (error) {
          logger.error("Health check failed:", error);
          res.status(500).json({
            success: false,
            message: "Health check failed",
            timestamp: new Date().toISOString(),
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }
    );
  }

  private initializeRoutes(): void {
    // API routes
    this.app.use("/api", (req: express.Request, res: express.Response) => {
      res.json({
        success: true,
        message: "ReachInbox Email Onebox API v1.0.0",
        endpoints: {
          health: "/health",
          auth: "/api/auth",
          emails: "/api/emails",
          notifications: "/api/notifications",
        },
      });
    });

    // Mount route handlers
    this.app.use("/api/auth", authRoutes);
    this.app.use("/api/emails", emailRoutes);
    this.app.use("/api/notifications", notificationRoutes);
  }

  private initializeErrorHandling(): void {
    // 404 handler
    this.app.use(notFound);

    // Global error handler
    this.app.use(errorHandler);
  }

  public async listen(): Promise<void> {
    this.app.listen(config.server.port, () => {
      logger.info(`🚀 Server is running on port ${config.server.port}`);
      logger.info(
        `📧 ReachInbox Email Onebox API started in ${config.server.nodeEnv} mode`
      );
      logger.info(
        `🔗 Health check: http://localhost:${config.server.port}/health`
      );
    });
  }
}

export default App;
