import Imap from "imap";
import { simpleParser, ParsedMail } from "mailparser";
import { EventEmitter } from "events";
import { config } from "../config/env";
import { logger } from "../utils/logger";
import {
  Email,
  EmailAccount,
  EmailAddress,
  Attachment,
  EmailCategory,
} from "../types";
import {
  generateId,
  generateEmailHash,
  sanitizeEmailContent,
  extractTextFromHtml,
  parseEmailAddress,
  getEmailDateRange,
  formatDateForImap,
  retry,
  sleep,
} from "../utils/helpers";

export class ImapService extends EventEmitter {
  private connections: Map<string, Imap> = new Map();
  private reconnectAttempts: Map<string, number> = new Map();
  private maxReconnectAttempts = 5;
  private reconnectDelay = 5000; // 5 seconds

  constructor() {
    super();
    this.setupAccounts();
  }

  private setupAccounts(): void {
    config.imap.accounts.forEach((accountConfig, index) => {
      if (accountConfig.user && accountConfig.password) {
        const account: EmailAccount = {
          id: accountConfig.id,
          email: accountConfig.user,
          host: accountConfig.host,
          port: accountConfig.port,
          secure: accountConfig.secure,
          password: accountConfig.password,
          isActive: true,
        };

        this.initializeAccount(account);
      } else {
        logger.warn(`Skipping account ${index + 1}: Missing credentials`);
      }
    });
  }

  private async initializeAccount(account: EmailAccount): Promise<void> {
    try {
      logger.info(`🔄 Initializing IMAP connection for ${account.email}`);

      const imap = new Imap({
        user: account.email,
        password: account.password,
        host: account.host,
        port: account.port,
        tls: account.secure,
        tlsOptions: { rejectUnauthorized: false },
        authTimeout: 3000,
        connTimeout: 60000,
        keepalive: true,
      });

      this.setupImapEvents(imap, account);
      this.connections.set(account.id, imap);

      await this.connectWithRetry(imap, account);
    } catch (error) {
      logger.error(`Failed to initialize account ${account.email}:`, error);
    }
  }

  private setupImapEvents(imap: Imap, account: EmailAccount): void {
    imap.once("ready", () => {
      logger.info(`✅ IMAP connected for ${account.email}`);
      this.reconnectAttempts.set(account.id, 0);
      this.emit("account:connected", account);

      // Start monitoring INBOX for new emails
      this.monitorFolder(imap, account, "INBOX");

      // Fetch recent emails (last 30 days)
      this.fetchRecentEmails(imap, account);
    });

    imap.once("error", (error: Error) => {
      logger.error(`❌ IMAP error for ${account.email}:`, error);
      this.emit("account:error", account, error);
      this.handleReconnection(account);
    });

    imap.once("end", () => {
      logger.warn(`🔌 IMAP connection ended for ${account.email}`);
      this.emit("account:disconnected", account);
      this.handleReconnection(account);
    });

    imap.on("mail", (numNewMsgs: number) => {
      logger.info(`📬 ${numNewMsgs} new email(s) for ${account.email}`);
      this.fetchNewEmails(imap, account, numNewMsgs);
    });

    imap.on("expunge", (seqno: number) => {
      logger.debug(`🗑️ Email expunged: ${seqno} for ${account.email}`);
    });
  }

  private async connectWithRetry(
    imap: Imap,
    account: EmailAccount
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const connectTimeout = setTimeout(() => {
        reject(new Error("Connection timeout"));
      }, 30000);

      imap.once("ready", () => {
        clearTimeout(connectTimeout);
        resolve();
      });

      imap.once("error", (error: Error) => {
        clearTimeout(connectTimeout);
        reject(error);
      });

      imap.connect();
    });
  }

  private async handleReconnection(account: EmailAccount): Promise<void> {
    const attempts = this.reconnectAttempts.get(account.id) || 0;

    if (attempts >= this.maxReconnectAttempts) {
      logger.error(`❌ Max reconnection attempts reached for ${account.email}`);
      this.emit("account:failed", account);
      return;
    }

    this.reconnectAttempts.set(account.id, attempts + 1);

    logger.info(
      `🔄 Reconnecting to ${account.email} (attempt ${attempts + 1}/${
        this.maxReconnectAttempts
      })`
    );

    await sleep(this.reconnectDelay * Math.pow(2, attempts)); // Exponential backoff

    const existingConnection = this.connections.get(account.id);
    if (existingConnection) {
      existingConnection.destroy();
    }

    await this.initializeAccount(account);
  }

  private async monitorFolder(
    imap: Imap,
    account: EmailAccount,
    folderName: string
  ): Promise<void> {
    try {
      await this.openFolder(imap, folderName);

      // Enable IDLE mode for real-time updates
      if (imap.serverSupports && imap.serverSupports("IDLE")) {
        logger.info(`👁️ Enabling IDLE mode for ${account.email}:${folderName}`);
        // Type assertion for IDLE functionality
        (imap as any).idle();
      } else {
        logger.warn(
          `⚠️ IDLE not supported for ${account.email}, using polling`
        );
        this.pollForChanges(imap, account, folderName);
      }
    } catch (error) {
      logger.error(
        `Failed to monitor folder ${folderName} for ${account.email}:`,
        error
      );
    }
  }

  private async openFolder(imap: Imap, folderName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.openBox(folderName, false, (error, box) => {
        if (error) {
          reject(error);
        } else {
          logger.debug(`📂 Opened folder: ${folderName}`);
          resolve();
        }
      });
    });
  }

  private async pollForChanges(
    imap: Imap,
    account: EmailAccount,
    folderName: string
  ): Promise<void> {
    // Fallback polling mechanism if IDLE is not supported
    setInterval(() => {
      this.fetchNewEmails(imap, account, 1);
    }, 30000); // Poll every 30 seconds
  }

  private async fetchRecentEmails(
    imap: Imap,
    account: EmailAccount
  ): Promise<void> {
    try {
      const { since } = getEmailDateRange();
      const formattedDate = formatDateForImap(since);

      logger.info(
        `📥 Fetching emails since ${formattedDate} for ${account.email}`
      );

      const searchCriteria = ["SINCE", formattedDate];

      imap.search(searchCriteria, (error, results) => {
        if (error) {
          logger.error(`Search error for ${account.email}:`, error);
          return;
        }

        if (results && results.length > 0) {
          logger.info(`📧 Found ${results.length} emails for ${account.email}`);
          this.fetchEmailsData(imap, account, results, "INBOX");
        } else {
          logger.info(`📭 No recent emails found for ${account.email}`);
        }
      });
    } catch (error) {
      logger.error(
        `Failed to fetch recent emails for ${account.email}:`,
        error
      );
    }
  }

  private async fetchNewEmails(
    imap: Imap,
    account: EmailAccount,
    count: number
  ): Promise<void> {
    try {
      // Search for unseen emails
      imap.search(["UNSEEN"], (error, results) => {
        if (error) {
          logger.error(`Search error for new emails ${account.email}:`, error);
          return;
        }

        if (results && results.length > 0) {
          logger.info(
            `📬 Found ${results.length} new emails for ${account.email}`
          );
          this.fetchEmailsData(imap, account, results.slice(-count), "INBOX");
        }
      });
    } catch (error) {
      logger.error(`Failed to fetch new emails for ${account.email}:`, error);
    }
  }

  private async fetchEmailsData(
    imap: Imap,
    account: EmailAccount,
    messageIds: number[],
    folder: string
  ): Promise<void> {
    if (messageIds.length === 0) return;

    const fetch = imap.fetch(messageIds, {
      bodies: "",
      struct: true,
      envelope: true,
    });

    fetch.on("message", (msg, seqno) => {
      this.processMessage(msg, seqno, account, folder);
    });

    fetch.once("error", (error: Error) => {
      logger.error(`Fetch error for ${account.email}:`, error);
    });

    fetch.once("end", () => {
      logger.debug(
        `✅ Finished fetching ${messageIds.length} emails for ${account.email}`
      );
    });
  }

  private processMessage(
    msg: any,
    seqno: number,
    account: EmailAccount,
    folder: string
  ): void {
    let rawEmail = "";
    let attributes: any = null;

    msg.on("body", (stream: NodeJS.ReadableStream) => {
      stream.on("data", (chunk: Buffer) => {
        rawEmail += chunk.toString("utf8");
      });
    });

    msg.once("attributes", (attrs: any) => {
      attributes = attrs;
    });

    msg.once("end", async () => {
      try {
        const parsedEmail = await simpleParser(rawEmail);
        const email = await this.convertToEmailObject(
          parsedEmail,
          account,
          folder,
          attributes
        );

        this.emit("email:received", email);
        logger.debug(
          `📧 Processed email: ${email.subject} from ${email.from.address}`
        );
      } catch (error) {
        logger.error(
          `Failed to process email ${seqno} for ${account.email}:`,
          error
        );
      }
    });
  }

  private async convertToEmailObject(
    parsedEmail: ParsedMail,
    account: EmailAccount,
    folder: string,
    attributes: any
  ): Promise<Email> {
    const messageId = parsedEmail.messageId || generateId();
    const emailId = generateEmailHash(messageId, account.id);

    // Parse addresses
    const from = this.parseEmailAddresses(parsedEmail.from)?.[0] || {
      address: "unknown@unknown.com",
    };
    const to = this.parseEmailAddresses(parsedEmail.to) || [];
    const cc = this.parseEmailAddresses(parsedEmail.cc) || [];
    const bcc = this.parseEmailAddresses(parsedEmail.bcc) || [];

    // Extract body content
    const bodyHtml = parsedEmail.html || "";
    const bodyText = parsedEmail.text || extractTextFromHtml(bodyHtml);

    // Process attachments
    const attachments = this.processAttachments(parsedEmail.attachments || []);

    // Extract flags
    const flags = attributes?.flags || [];

    const email: Email = {
      id: emailId,
      messageId,
      accountId: account.id,
      from,
      to,
      cc,
      bcc,
      subject: sanitizeEmailContent(parsedEmail.subject || "(No Subject)"),
      body: sanitizeEmailContent(bodyHtml),
      bodyText: sanitizeEmailContent(bodyText),
      date: parsedEmail.date || new Date(),
      folder,
      flags,
      attachments,
      category: EmailCategory.UNCATEGORIZED,
      confidence: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return email;
  }

  private parseEmailAddresses(addresses: any): EmailAddress[] | undefined {
    if (!addresses) return undefined;

    const addressArray = Array.isArray(addresses) ? addresses : [addresses];

    return addressArray.map((addr: any) => ({
      name: addr.name || undefined,
      address: addr.address || addr.toString(),
    }));
  }

  private processAttachments(attachments: any[]): Attachment[] {
    return attachments.map((attachment: any) => ({
      filename: attachment.filename || "unnamed",
      contentType: attachment.contentType || "application/octet-stream",
      size: attachment.size || 0,
      contentId: attachment.contentId || undefined,
    }));
  }

  public async disconnect(accountId?: string): Promise<void> {
    if (accountId) {
      const connection = this.connections.get(accountId);
      if (connection) {
        connection.end();
        this.connections.delete(accountId);
        logger.info(`🔌 Disconnected account: ${accountId}`);
      }
    } else {
      // Disconnect all connections
      for (const [id, connection] of this.connections) {
        connection.end();
        logger.info(`🔌 Disconnected account: ${id}`);
      }
      this.connections.clear();
    }
  }

  public getConnectionStatus(): { [accountId: string]: boolean } {
    const status: { [accountId: string]: boolean } = {};

    for (const [accountId, connection] of this.connections) {
      status[accountId] = connection.state === "authenticated";
    }

    return status;
  }

  public async reconnectAccount(accountId: string): Promise<void> {
    const accountConfig = config.imap.accounts.find(
      (acc) => acc.id === accountId
    );

    if (!accountConfig) {
      throw new Error(`Account ${accountId} not found in configuration`);
    }

    const account: EmailAccount = {
      id: accountConfig.id,
      email: accountConfig.user,
      host: accountConfig.host,
      port: accountConfig.port,
      secure: accountConfig.secure,
      password: accountConfig.password,
      isActive: true,
    };

    await this.disconnect(accountId);
    await this.initializeAccount(account);
  }
}

export default ImapService;
