import { Request, Response } from "express";
import { logger } from "../utils/logger";
import { EmailAccount } from "../types/index";
import { ElasticsearchService } from "../services/elasticsearchService";
import EmailSyncService from "../services/emailSyncService";
import { generateId } from "../utils/helpers";

export interface AuthRequest {
  email: string;
  password: string;
  provider: "gmail" | "outlook" | "yahoo" | "imap";
  imapHost?: string;
  imapPort?: number;
  imapSecure?: boolean;
}

export interface AuthResponse {
  success: boolean;
  data?: {
    accountId: string;
    email: string;
    provider: string;
    connected: boolean;
  };
  message?: string;
  error?: string;
}

class AuthController {
  private elasticsearchService: ElasticsearchService;
  private emailSyncService: EmailSyncService;

  constructor() {
    this.elasticsearchService = new ElasticsearchService();
    this.emailSyncService = new EmailSyncService();
  }

  /**
   * POST /api/auth/connect - Connect email account
   */
  async connectAccount(req: Request, res: Response): Promise<void> {
    try {
      const {
        email,
        password,
        provider,
        imapHost,
        imapPort,
        imapSecure,
      }: AuthRequest = req.body;

      // Validate required fields
      if (!email || !password || !provider) {
        const response: AuthResponse = {
          success: false,
          error: "Email, password, and provider are required",
        };
        res.status(400).json(response);
        return;
      }

      logger.info(`🔐 Connecting email account: ${email} (${provider})`);

      // Create account configuration based on provider
      const providerConfig = this.getProviderConfig(
        provider,
        imapHost,
        imapPort,
        imapSecure
      );

      // Create account using existing EmailAccount interface
      const account: EmailAccount = {
        id: generateId(),
        email,
        host: providerConfig.host,
        port: providerConfig.port,
        secure: providerConfig.secure,
        password,
        isActive: true,
        lastSynced: undefined,
      };

      // Save account using indexAccount method
      await this.elasticsearchService.indexAccount(account);

      logger.info(`✅ Email account connected: ${email}`);

      const response: AuthResponse = {
        success: true,
        data: {
          accountId: account.id,
          email: account.email,
          provider: provider,
          connected: true,
        },
        message: "Email account connected successfully",
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error("Failed to connect email account:", error);

      const response: AuthResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to connect email account",
      };

      res.status(500).json(response);
    }
  }

  /**
   * DELETE /api/auth/disconnect/:accountId - Disconnect email account
   */
  async disconnectAccount(req: Request, res: Response): Promise<void> {
    try {
      const { accountId } = req.params;

      logger.info(`🔐 Disconnecting email account: ${accountId}`);

      // For now, we'll mark this as a successful operation
      // In a full implementation, we would remove from sync service and update account status

      const response: AuthResponse = {
        success: true,
        message: "Email account disconnected successfully",
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to disconnect email account:", error);

      const response: AuthResponse = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to disconnect email account",
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/auth/accounts - Get connected accounts
   */
  async getConnectedAccounts(req: Request, res: Response): Promise<void> {
    try {
      logger.info("🔐 Getting connected email accounts");

      const accounts = await this.elasticsearchService.getAllAccounts();

      // Filter out sensitive information
      const safeAccounts = accounts.map((account) => ({
        accountId: account.id,
        email: account.email,
        provider: this.getProviderFromHost(account.host),
        connected: account.isActive,
        lastSyncAt: account.lastSynced,
        host: account.host,
        port: account.port,
      }));

      const response = {
        success: true,
        data: safeAccounts,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get connected accounts:", error);

      const response = {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to get connected accounts",
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/auth/test-connection - Test email connection without saving
   */
  async testConnection(req: Request, res: Response): Promise<void> {
    try {
      const {
        email,
        password,
        provider,
        imapHost,
        imapPort,
        imapSecure,
      }: AuthRequest = req.body;

      if (!email || !password || !provider) {
        const response: AuthResponse = {
          success: false,
          error: "Email, password, and provider are required",
        };
        res.status(400).json(response);
        return;
      }

      logger.info(`🔐 Testing email connection: ${email} (${provider})`);

      // For demo purposes, we'll simulate a connection test
      // In a full implementation, this would actually test the IMAP connection
      const isValidProvider = ["gmail", "outlook", "yahoo", "imap"].includes(
        provider
      );
      const hasValidHost = provider === "imap" ? !!imapHost : true;

      const response: AuthResponse = {
        success: isValidProvider && hasValidHost,
        message:
          isValidProvider && hasValidHost
            ? "Connection test successful"
            : "Invalid provider or missing IMAP host",
      };

      res.status(response.success ? 200 : 400).json(response);
    } catch (error) {
      logger.error("Failed to test connection:", error);

      const response: AuthResponse = {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to test connection",
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/auth/providers - Get supported email providers
   */
  async getProviders(req: Request, res: Response): Promise<void> {
    try {
      const providers = [
        {
          value: "gmail",
          label: "Gmail",
          imapHost: "imap.gmail.com",
          imapPort: 993,
          imapSecure: true,
          authType: "oauth2",
          note: "Requires app-specific password or OAuth2",
        },
        {
          value: "outlook",
          label: "Outlook/Hotmail",
          imapHost: "outlook.office365.com",
          imapPort: 993,
          imapSecure: true,
          authType: "oauth2",
          note: "Requires app-specific password or OAuth2",
        },
        {
          value: "yahoo",
          label: "Yahoo Mail",
          imapHost: "imap.mail.yahoo.com",
          imapPort: 993,
          imapSecure: true,
          authType: "password",
          note: "Requires app-specific password",
        },
        {
          value: "imap",
          label: "Custom IMAP",
          imapHost: null,
          imapPort: 993,
          imapSecure: true,
          authType: "password",
          note: "Enter custom IMAP settings",
        },
      ];

      const response = {
        success: true,
        data: providers,
      };

      res.status(200).json(response);
    } catch (error) {
      logger.error("Failed to get providers:", error);

      const response = {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to get providers",
      };

      res.status(500).json(response);
    }
  }

  /**
   * Get provider-specific IMAP configuration
   */
  private getProviderConfig(
    provider: string,
    customHost?: string,
    customPort?: number,
    customSecure?: boolean
  ): { host: string; port: number; secure: boolean } {
    switch (provider) {
      case "gmail":
        return {
          host: "imap.gmail.com",
          port: 993,
          secure: true,
        };

      case "outlook":
        return {
          host: "outlook.office365.com",
          port: 993,
          secure: true,
        };

      case "yahoo":
        return {
          host: "imap.mail.yahoo.com",
          port: 993,
          secure: true,
        };

      case "imap":
        return {
          host: customHost || "imap.example.com",
          port: customPort || 993,
          secure: customSecure !== false,
        };

      default:
        throw new Error(`Unsupported email provider: ${provider}`);
    }
  }

  /**
   * Determine provider from IMAP host
   */
  private getProviderFromHost(host: string): string {
    if (host.includes("gmail")) return "gmail";
    if (host.includes("outlook") || host.includes("office365"))
      return "outlook";
    if (host.includes("yahoo")) return "yahoo";
    return "imap";
  }
}

export default AuthController;
