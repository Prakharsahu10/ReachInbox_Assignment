import { Router } from "express";
import EmailController from "../controllers/emailController";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();
const emailController = new EmailController();

/**
 * @route GET /api/emails
 * @desc Get emails with filtering and pagination
 * @access Public
 * @query page - Page number (default: 1)
 * @query limit - Items per page (default: 50, max: 100)
 * @query search - Search term for subject/body/sender
 * @query category - Filter by email category
 * @query folder - Filter by folder
 * @query account - Filter by account ID
 * @query dateFrom - Filter from date (ISO string)
 * @query dateTo - Filter to date (ISO string)
 * @query sortBy - Sort field (date, subject, from)
 * @query sortOrder - Sort order (asc, desc)
 */
router.get("/", asyncHandler(emailController.getEmails.bind(emailController)));

/**
 * @route GET /api/emails/stats
 * @desc Get email statistics and sync status
 * @access Public
 */
router.get(
  "/stats",
  asyncHandler(emailController.getEmailStats.bind(emailController))
);

/**
 * @route GET /api/emails/categories
 * @desc Get available email categories
 * @access Public
 */
router.get(
  "/categories",
  asyncHandler(emailController.getCategories.bind(emailController))
);

/**
 * @route GET /api/emails/accounts
 * @desc Get email accounts
 * @access Public
 */
router.get(
  "/accounts",
  asyncHandler(emailController.getAccounts.bind(emailController))
);

/**
 * @route GET /api/emails/:id
 * @desc Get specific email by ID
 * @access Public
 * @param id - Email ID
 */
router.get(
  "/:id",
  asyncHandler(emailController.getEmailById.bind(emailController))
);

/**
 * @route PUT /api/emails/:id/category
 * @desc Update email category
 * @access Public
 * @param id - Email ID
 * @body category - New category
 * @body confidence - Confidence score (optional)
 */
router.put(
  "/:id/category",
  asyncHandler(emailController.updateEmailCategory.bind(emailController))
);

/**
 * @route POST /api/emails/sync
 * @desc Trigger manual email sync
 * @access Public
 * @body accountId - Account ID to sync (optional, syncs all if not provided)
 */
router.post(
  "/sync",
  asyncHandler(emailController.triggerSync.bind(emailController))
);

export default router;
