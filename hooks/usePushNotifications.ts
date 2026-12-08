/**
 * 📱 usePushNotifications Hook
 * Initialize push notifications on app start
 * Registers device with backend and sets up listeners
 * 
 * ✅ Features:
 * - Deduplication of notifications (prevents duplicates)
 * - Direct navigation to signalement with fallback
 * - Debounced cache invalidation (prevents multiple cache flushes)
 * - Proper error handling
 */

import { useEffect, useRef, useCallback } from "react";
import { useAuth } from "./useAuth";
import { useNavigation } from "@react-navigation/core";
import * as NotificationsLib from "expo-notifications";
import {
  getExpoPushToken,
  requestNotificationPermissions,
  registerDeviceWithBackend,
  setupNotificationListeners,
} from "../services/pushNotificationService";
import { notificationDeduplicateService } from "../services/notificationDeduplicate";
import { signalementService } from "../services/api";

export function usePushNotifications() {
  const { user, accessToken } = useAuth();
  const navigation = useNavigation<any>();
  const notificationIdRef = useRef<string | undefined>();
  const cacheInvalidateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 🎯 Handle notification tap with direct navigation
  const handleNotificationTap = useCallback(
    async (notificationData: Record<string, any>) => {
      try {
        const signalementId = notificationData?.signalement_id;

        if (!signalementId) {
          console.warn("⚠️ No signalement_id in notification data");
          return;
        }

        console.log("🔗 Navigating to signalement:", signalementId);

        // Try to fetch signalement data for direct navigation
        try {
          const signalement = await signalementService.getById(signalementId);
          console.log("✅ Fetched signalement from API:");

          // Navigate directly with signalement data (no need to depend on list cache)
          navigation.navigate("SignalementDetail", {
            signalement,
          });

          console.log("📄 Navigated to SignalementDetail (via API data)");
        } catch (apiError) {
          // Fallback: Navigate to SignalementsScreen and let it handle loading
          console.warn(
            "⚠️ Could not fetch signalement from API, falling back to Signalements list"
          );
          navigation.navigate("Signalements", {
            initialSignalementId: signalementId,
          });
        }
      } catch (error) {
        console.error("❌ Error handling notification tap:", error);
      }
    },
    [navigation]
  );

  // 🧹 Debounced cache invalidation (max 1 per 2 seconds)
  const invalidateCacheDebounced = useCallback(() => {
    // Clear existing timeout if any
    if (cacheInvalidateTimeoutRef.current) {
      clearTimeout(cacheInvalidateTimeoutRef.current);
    }

    // Schedule new invalidation with debounce
    cacheInvalidateTimeoutRef.current = setTimeout(() => {
      try {
        const { queryClient } = require("../App");
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
        queryClient.invalidateQueries({ queryKey: ["notifications", "unread", "count"] });
        console.log("🔄 Cache invalidated (debounced)");
      } catch (error) {
        console.warn("⚠️ Could not invalidate cache:", error);
      }
    }, 2000); // Debounce: wait 2 seconds before invalidating
  }, []);

  useEffect(() => {
    const initializePushNotifications = async () => {
      try {
        // Skip if not authenticated
        if (!user || !accessToken) {
          console.log("⚠️ User not authenticated, skipping push notifications setup");
          return;
        }

        console.log("📱 Initializing push notifications...");

        // Step 1: Request permissions
        const hasPermission = await requestNotificationPermissions();
        if (!hasPermission) {
          console.warn("⚠️ User denied notification permissions");
          return;
        }

        // Step 2: Get push token
        const pushToken = await getExpoPushToken();
        if (!pushToken) {
          console.warn("⚠️ Failed to get push token");
          return;
        }

        // Step 3: Register device with backend
        const registration = await registerDeviceWithBackend(
          pushToken,
          accessToken,
          {
            app_version: "1.0.0",
          }
        );

        if (!registration.success) {
          console.error("❌ Failed to register device:", registration.error);
          return;
        }

        console.log("✅ Push notifications initialized successfully");

        // Step 4: Setup notification listeners
        const unsubscribe = setupNotificationListeners(
          (notification: NotificationsLib.Notification) => {
            // Handle notification received while app is in foreground
            notificationIdRef.current = notification.request.identifier;

            const notificationData = notification.request.content.data;
            const signalementId = notificationData?.signalement_id as string;

            console.log("📬 Notification received (foreground):", {
              title: notification.request.content.title,
              body: notification.request.content.body,
              signalementId,
            });

            // 🚫 DEDUPLICATION: Check if we already processed this notification
            if (
              notificationDeduplicateService.isDuplicate(
                notification.request.identifier,
                signalementId
              )
            ) {
              console.log("🚫 Skipping duplicate notification");
              return; // Skip duplicate
            }

            // ✅ Mark as processed
            notificationDeduplicateService.markAsProcessed(
              notification.request.identifier,
              signalementId
            );

            // 🔄 Invalidate cache with debouncing (prevents multiple invalidations)
            invalidateCacheDebounced();
          },
          (response: NotificationsLib.NotificationResponse) => {
            // Handle notification tap
            const { notification } = response;

            console.log("👆 User tapped notification");

            const notificationData = notification.request.content.data;
            const signalementId = notificationData?.signalement_id as string;

            // 🚫 DEDUPLICATION: Prevent duplicate tap handling
            if (
              notificationDeduplicateService.isDuplicate(
                notification.request.identifier,
                signalementId
              )
            ) {
              console.log("🚫 Skipping duplicate tap");
              return;
            }

            // ✅ Mark tap as processed
            notificationDeduplicateService.markAsProcessed(
              notification.request.identifier,
              signalementId
            );

            // 🔗 Navigate to signalement
            handleNotificationTap(notificationData);
          }
        );

        // Cleanup listeners on unmount
        return unsubscribe;
      } catch (error) {
        console.error("❌ Error initializing push notifications:", error);
      }
    };

    initializePushNotifications();

    // Cleanup on unmount
    return () => {
      if (cacheInvalidateTimeoutRef.current) {
        clearTimeout(cacheInvalidateTimeoutRef.current);
      }
      // Cleanup deduplication cache periodically
      notificationDeduplicateService.cleanup();
    };
  }, [user, accessToken, navigation, handleNotificationTap, invalidateCacheDebounced]);

  return {
    pushNotificationsReady: !!user && !!accessToken,
  };
}
