import OpenAI from "openai";
import { config } from "../config/env";
import { logger } from "../utils/logger";
import {
  Email,
  EmailCategory,
  AICategorizationRequest,
  AICategorizationResponse,
} from "../types";
import { retry, truncateText, extractTextFromHtml } from "../utils/helpers";

export class AIService {
  private openai?: OpenAI;
  private maxRetries = 3;
  private retryDelay = 1000;

  constructor() {
    if (!config.ai.openaiApiKey) {
      logger.warn(
        "⚠️ OpenAI API key not provided. AI features will be disabled."
      );
      return;
    }

    this.openai = new OpenAI({
      apiKey: config.ai.openaiApiKey,
    });

    logger.info("🤖 AI Service initialized with OpenAI");
  }

  /**
   * Categorize an email using AI
   */
  async categorizeEmail(email: Email): Promise<AICategorizationResponse> {
    try {
      if (!this.openai) {
        throw new Error("OpenAI client not initialized");
      }

      const request: AICategorizationRequest = {
        subject: email.subject,
        body: email.bodyText || extractTextFromHtml(email.body),
        from: email.from.address,
      };

      const response = await retry(
        () => this.performCategorization(request),
        this.maxRetries,
        this.retryDelay
      );

      logger.debug(
        `🤖 Email categorized: ${email.subject} -> ${response.category} (${response.confidence})`
      );

      return response;
    } catch (error) {
      logger.error("Failed to categorize email with AI:", error);

      // Fallback to rule-based categorization
      return this.fallbackCategorization(email);
    }
  }

  /**
   * Perform AI categorization using OpenAI
   */
  private async performCategorization(
    request: AICategorizationRequest
  ): Promise<AICategorizationResponse> {
    if (!this.openai) {
      throw new Error("OpenAI client not initialized");
    }

    const prompt = this.buildCategorizationPrompt(request);

    const completion = await this.openai.chat.completions.create({
      model: config.ai.model,
      messages: [
        {
          role: "system",
          content: this.getSystemPrompt(),
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.1,
      max_tokens: 150,
    });

    const response = completion.choices[0]?.message?.content;

    if (!response) {
      throw new Error("No response from OpenAI");
    }

    return this.parseAIResponse(response);
  }

  /**
   * Build the prompt for email categorization
   */
  private buildCategorizationPrompt(request: AICategorizationRequest): string {
    const bodyText = truncateText(request.body, 1000); // Limit content to avoid token limits

    return `
Please categorize the following email:

From: ${request.from}
Subject: ${request.subject}
Body: ${bodyText}

Analyze the content and determine the most appropriate category based on these criteria:

1. INTERESTED: The sender shows genuine interest in your product/service, wants to learn more, asks questions about features/pricing, or expresses intent to move forward
2. MEETING_BOOKED: The email confirms, schedules, or discusses meeting arrangements, calendar invites, or appointment confirmations
3. NOT_INTERESTED: Clear rejection, unsubscribe requests, or explicit statements of no interest
4. SPAM: Promotional content, suspicious links, irrelevant bulk emails, or obvious spam characteristics
5. OUT_OF_OFFICE: Automated replies indicating the person is away, vacation responses, or auto-responders

Respond in this exact JSON format:
{
  "category": "CATEGORY_NAME",
  "confidence": 0.95,
  "reasoning": "Brief explanation"
}
    `.trim();
  }

  /**
   * System prompt for consistent categorization
   */
  private getSystemPrompt(): string {
    return `
You are an expert email classifier for a business email management system. Your task is to categorize emails into one of five specific categories based on their content and intent.

You must analyze the email content carefully and provide:
1. The most appropriate category from the 5 available options
2. A confidence score between 0.0 and 1.0
3. A brief reasoning for your decision

Be conservative with high confidence scores - only use 0.9+ when you're absolutely certain.
Consider the context of business communications and lead management.
Pay attention to tone, intent, and specific keywords that indicate interest level.

Always respond with valid JSON in the exact format requested.
    `.trim();
  }

  /**
   * Parse AI response and extract categorization
   */
  private parseAIResponse(response: string): AICategorizationResponse {
    try {
      // Clean up the response (remove any markdown formatting)
      const cleanResponse = response.replace(/```json\n?|\n?```/g, "").trim();

      const parsed = JSON.parse(cleanResponse);

      // Validate the response structure
      if (!parsed.category || typeof parsed.confidence !== "number") {
        throw new Error("Invalid AI response structure");
      }

      // Convert category to enum value
      const category = this.mapCategoryToEnum(parsed.category);

      // Ensure confidence is within valid range
      const confidence = Math.max(0, Math.min(1, parsed.confidence));

      return {
        category,
        confidence,
        reasoning: parsed.reasoning || "AI categorization",
      };
    } catch (error) {
      logger.error("Failed to parse AI response:", error);
      logger.debug("Raw AI response:", response);

      // Return default categorization
      return {
        category: EmailCategory.UNCATEGORIZED,
        confidence: 0.1,
        reasoning: "Failed to parse AI response",
      };
    }
  }

  /**
   * Map category string to enum
   */
  private mapCategoryToEnum(category: string): EmailCategory {
    const categoryMap: { [key: string]: EmailCategory } = {
      INTERESTED: EmailCategory.INTERESTED,
      MEETING_BOOKED: EmailCategory.MEETING_BOOKED,
      NOT_INTERESTED: EmailCategory.NOT_INTERESTED,
      SPAM: EmailCategory.SPAM,
      OUT_OF_OFFICE: EmailCategory.OUT_OF_OFFICE,
    };

    const upperCategory = category.toUpperCase();
    return categoryMap[upperCategory] || EmailCategory.UNCATEGORIZED;
  }

  /**
   * Fallback rule-based categorization when AI fails
   */
  private fallbackCategorization(email: Email): AICategorizationResponse {
    const subject = email.subject.toLowerCase();
    const body = (email.bodyText || email.body).toLowerCase();
    const content = `${subject} ${body}`;

    // Out of office patterns
    if (this.isOutOfOffice(content)) {
      return {
        category: EmailCategory.OUT_OF_OFFICE,
        confidence: 0.9,
        reasoning: "Rule-based: Out of office keywords detected",
      };
    }

    // Spam patterns
    if (this.isSpam(content, email.from.address)) {
      return {
        category: EmailCategory.SPAM,
        confidence: 0.8,
        reasoning: "Rule-based: Spam patterns detected",
      };
    }

    // Meeting patterns
    if (this.isMeetingRelated(content)) {
      return {
        category: EmailCategory.MEETING_BOOKED,
        confidence: 0.7,
        reasoning: "Rule-based: Meeting keywords detected",
      };
    }

    // Not interested patterns
    if (this.isNotInterested(content)) {
      return {
        category: EmailCategory.NOT_INTERESTED,
        confidence: 0.8,
        reasoning: "Rule-based: Rejection keywords detected",
      };
    }

    // Interest patterns
    if (this.isInterested(content)) {
      return {
        category: EmailCategory.INTERESTED,
        confidence: 0.6,
        reasoning: "Rule-based: Interest keywords detected",
      };
    }

    return {
      category: EmailCategory.UNCATEGORIZED,
      confidence: 0.1,
      reasoning: "Rule-based: No clear patterns detected",
    };
  }

  /**
   * Rule-based pattern detection methods
   */
  private isOutOfOffice(content: string): boolean {
    const patterns = [
      "out of office",
      "auto reply",
      "automatic reply",
      "vacation",
      "away from office",
      "currently away",
      "will be back",
      "returning on",
      "limited access to email",
      "auto-reply",
      "automated response",
      "holiday",
      "leave of absence",
    ];
    return patterns.some((pattern) => content.includes(pattern));
  }

  private isSpam(content: string, fromAddress: string): boolean {
    const spamPatterns = [
      "click here",
      "limited time offer",
      "act now",
      "free money",
      "make money fast",
      "viagra",
      "cialis",
      "weight loss",
      "get rich quick",
      "nigerian prince",
      "lottery winner",
      "congratulations you have won",
      "claim your prize",
    ];

    const suspiciousDomains = ["noreply", "no-reply", "donotreply"];

    return (
      spamPatterns.some((pattern) => content.includes(pattern)) ||
      suspiciousDomains.some((domain) => fromAddress.includes(domain))
    );
  }

  private isMeetingRelated(content: string): boolean {
    const patterns = [
      "meeting",
      "schedule",
      "calendar",
      "appointment",
      "call",
      "zoom",
      "teams meeting",
      "conference",
      "available",
      "time slot",
      "book a time",
      "lets meet",
      "let's meet",
      "meeting invite",
      "calendar invite",
    ];
    return patterns.some((pattern) => content.includes(pattern));
  }

  private isNotInterested(content: string): boolean {
    const patterns = [
      "not interested",
      "no thank you",
      "no thanks",
      "unsubscribe",
      "remove me",
      "stop emailing",
      "not a good fit",
      "not right for us",
      "no longer interested",
      "please remove",
      "opt out",
      "cancel subscription",
    ];
    return patterns.some((pattern) => content.includes(pattern));
  }

  private isInterested(content: string): boolean {
    const patterns = [
      "interested",
      "tell me more",
      "learn more",
      "more information",
      "pricing",
      "demo",
      "trial",
      "sign up",
      "get started",
      "how much",
      "cost",
      "sounds good",
      "looks interesting",
      "would like to know",
      "can you",
    ];
    return patterns.some((pattern) => content.includes(pattern));
  }

  /**
   * Batch categorize multiple emails
   */
  async categorizeEmails(
    emails: Email[]
  ): Promise<Map<string, AICategorizationResponse>> {
    const results = new Map<string, AICategorizationResponse>();

    // Process emails in batches to avoid rate limits
    const batchSize = 5;

    for (let i = 0; i < emails.length; i += batchSize) {
      const batch = emails.slice(i, i + batchSize);

      const promises = batch.map(async (email) => {
        try {
          const result = await this.categorizeEmail(email);
          results.set(email.id, result);
        } catch (error) {
          logger.error(`Failed to categorize email ${email.id}:`, error);
          results.set(email.id, {
            category: EmailCategory.UNCATEGORIZED,
            confidence: 0.1,
            reasoning: "Categorization failed",
          });
        }
      });

      await Promise.allSettled(promises);

      // Add delay between batches to respect rate limits
      if (i + batchSize < emails.length) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    logger.info(`🤖 Categorized ${results.size} emails`);
    return results;
  }

  /**
   * Get categorization statistics
   */
  getCategoryStats(categorizations: AICategorizationResponse[]): any {
    const stats = {
      total: categorizations.length,
      categories: {} as any,
      averageConfidence: 0,
    };

    // Count by category
    categorizations.forEach((cat) => {
      stats.categories[cat.category] =
        (stats.categories[cat.category] || 0) + 1;
    });

    // Calculate average confidence
    const totalConfidence = categorizations.reduce(
      (sum, cat) => sum + cat.confidence,
      0
    );
    stats.averageConfidence =
      categorizations.length > 0 ? totalConfidence / categorizations.length : 0;

    return stats;
  }

  /**
   * Check if AI service is available
   */
  isAvailable(): boolean {
    return !!this.openai && !!config.ai.openaiApiKey;
  }
}

export default AIService;
