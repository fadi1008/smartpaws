/**
 * ⚠️ DEPRECATED: Use usePushNotifications from pushNotificationService instead
 * This file is kept for backwards compatibility but should not be used
 * The actual push notifications are handled by:
 * - services/pushNotificationService.ts
 * - hooks/usePushNotifications.ts
 */

export const usePushTokens = () => {
  throw new Error(
    'usePushTokens is deprecated. Use usePushNotifications from hooks/usePushNotifications.ts instead'
  );
};
