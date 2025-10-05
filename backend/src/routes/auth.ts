import { Router } from "express";
import AuthController from "../controllers/authController";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();
const authController = new AuthController();

/**
 * @route POST /api/auth/connect
 * @desc Connect email account
 * @access Public
 * @body email - Email address
 * @body password - Email password or app password
 * @body provider - Email provider (gmail, outlook, yahoo, imap)
 * @body imapHost - Custom IMAP host (required for 'imap' provider)
 * @body imapPort - Custom IMAP port (optional)
 * @body imapSecure - Use SSL/TLS (optional, default: true)
 */
router.post(
  "/connect",
  asyncHandler(authController.connectAccount.bind(authController))
);

/**
 * @route DELETE /api/auth/disconnect/:accountId
 * @desc Disconnect email account
 * @access Public
 * @param accountId - Account ID to disconnect
 */
router.delete(
  "/disconnect/:accountId",
  asyncHandler(authController.disconnectAccount.bind(authController))
);

/**
 * @route GET /api/auth/accounts
 * @desc Get connected email accounts
 * @access Public
 */
router.get(
  "/accounts",
  asyncHandler(authController.getConnectedAccounts.bind(authController))
);

/**
 * @route POST /api/auth/test-connection
 * @desc Test email connection without saving
 * @access Public
 * @body email - Email address
 * @body password - Email password or app password
 * @body provider - Email provider (gmail, outlook, yahoo, imap)
 * @body imapHost - Custom IMAP host (required for 'imap' provider)
 * @body imapPort - Custom IMAP port (optional)
 * @body imapSecure - Use SSL/TLS (optional, default: true)
 */
router.post(
  "/test-connection",
  asyncHandler(authController.testConnection.bind(authController))
);

/**
 * @route GET /api/auth/providers
 * @desc Get supported email providers
 * @access Public
 */
router.get(
  "/providers",
  asyncHandler(authController.getProviders.bind(authController))
);

export default router;
