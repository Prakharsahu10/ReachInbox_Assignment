import { Router } from "express";
import NotificationController from "../controllers/notificationController";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();
const notificationController = new NotificationController();

/**
 * @route GET /api/notifications/status
 * @desc Get notification service status
 * @access Public
 */
router.get(
  "/status",
  asyncHandler(notificationController.getStatus.bind(notificationController))
);

/**
 * @route GET /api/notifications/config
 * @desc Get notification configuration
 * @access Public
 */
router.get(
  "/config",
  asyncHandler(notificationController.getConfig.bind(notificationController))
);

/**
 * @route POST /api/notifications/test
 * @desc Test all notification channels
 * @access Public
 */
router.post(
  "/test",
  asyncHandler(
    notificationController.testNotifications.bind(notificationController)
  )
);

/**
 * @route PUT /api/notifications/enable
 * @desc Enable/disable notifications
 * @access Public
 * @body enabled - Boolean to enable/disable notifications
 */
router.put(
  "/enable",
  asyncHandler(
    notificationController.toggleNotifications.bind(notificationController)
  )
);

// Slack-specific routes
/**
 * @route POST /api/notifications/slack/test
 * @desc Test Slack connection
 * @access Public
 */
router.post(
  "/slack/test",
  asyncHandler(notificationController.testSlack.bind(notificationController))
);

/**
 * @route POST /api/notifications/slack/send
 * @desc Send custom Slack notification
 * @access Public
 * @body message - Message to send to Slack
 */
router.post(
  "/slack/send",
  asyncHandler(
    notificationController.sendSlackMessage.bind(notificationController)
  )
);

// Webhook-specific routes
/**
 * @route POST /api/notifications/webhook/test
 * @desc Test webhook connection
 * @access Public
 */
router.post(
  "/webhook/test",
  asyncHandler(notificationController.testWebhook.bind(notificationController))
);

/**
 * @route POST /api/notifications/webhook/send
 * @desc Send custom webhook
 * @access Public
 * @body event - Event name for the webhook
 * @body data - Data payload for the webhook
 */
router.post(
  "/webhook/send",
  asyncHandler(notificationController.sendWebhook.bind(notificationController))
);

export default router;
