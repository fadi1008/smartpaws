/**
 * 📱 Push Notifications Service
 * Handles Expo push notification registration, listening, and device token management
 */

import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { API_BASE_URL } from "../services/api";
import axios from "axios";

// Configure how notifications should behave when app is foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export interface DeviceTokenResponse {
  success: boolean;
  device_id?: string;
  message?: string;
  error?: string;
}

/**
 * Get Expo push token for this device
 * Returns null if not on a physical device or if error occurs
 */
export async function getExpoPushToken(): Promise<string | null> {
  if (!Device.isDevice) {
    console.warn("⚠️ Not running on physical device, push tokens unavailable");
    return null;
  }

  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      console.error("❌ Missing EAS project ID in app.json");
      return null;
    }

    const token = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    console.log("✅ Got Expo push token:", token.data.substring(0, 30) + "...");
    return token.data;
  } catch (error) {
    console.error("❌ Error getting push token:", error);
    return null;
  }
}

/**
 * Request notification permissions from user
 * Required for push notifications to work
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    const { granted } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
        allowProvisional: true,
      },
    });

    if (granted) {
      console.log("✅ Notification permissions granted");
      return true;
    } else {
      console.warn("⚠️ Notification permissions denied");
      return false;
    }
  } catch (error) {
    console.error("❌ Error requesting notification permissions:", error);
    return false;
  }
}

/**
 * Register device with backend
 * Sends push token to backend so server can send notifications to this device
 */
export async function registerDeviceWithBackend(
  pushToken: string,
  accessToken: string,
  deviceInfo?: {
    device_name?: string;
    device_os?: string;
    app_version?: string;
  }
): Promise<DeviceTokenResponse> {
  if (!pushToken || !accessToken) {
    return {
      success: false,
      error: "Missing push token or access token",
    };
  }

  try {
    const response = await axios.post(
      `${API_BASE_URL}/devices/register`,
      {
        push_token: pushToken,
        device_name: deviceInfo?.device_name || `${Platform.OS} Device`,
        device_os: deviceInfo?.device_os || Platform.OS,
        app_version: deviceInfo?.app_version,
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = response.data;
    console.log(
      "✅ Device registered successfully:",
      data.id || "unknown id"
    );

    return {
      success: true,
      device_id: data.id,
      message: "Device registered successfully",
    };
  } catch (error: any) {
    const errorMsg =
      error?.response?.data?.detail ||
      error?.message ||
      "Failed to register device";
    console.error("❌ Error registering device:", errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Setup push notification listeners
 * Call this once on app startup to listen for incoming notifications
 */
export function setupNotificationListeners(
  onNotificationReceived: (notification: Notifications.Notification) => void,
  onNotificationResponse?: (
    response: Notifications.NotificationResponse
  ) => void
) {
  // Listen for notifications when app is in foreground
  const foregroundSubscription = Notifications.addNotificationReceivedListener(
    (notification) => {
      console.log("📬 Notification received (app in foreground):", {
        title: notification.request.content.title,
        body: notification.request.content.body,
      });
      onNotificationReceived(notification);
    }
  );

  // Listen for notification taps/responses
  const responseSubscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      console.log("👆 User tapped notification:", {
        title: response.notification.request.content.title,
      });
      onNotificationResponse?.(response);
    }
  );

  // Return cleanup function
  return () => {
    foregroundSubscription.remove();
    responseSubscription.remove();
  };
}

/**
 * Test notification (for development)
 * Sends a local notification to verify setup works
 */
export async function sendTestNotification() {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "🐾 Test Notification",
        body: "If you see this, push notifications are working!",
        badge: 1,
        sound: "default",
        data: {
          test: true,
        },
      },
      trigger: {
        seconds: 2,
      },
    });
    console.log("✅ Test notification scheduled");
  } catch (error) {
    console.error("❌ Error sending test notification:", error);
  }
}

/**
 * Get number of pending notifications
 */
export async function getPendingNotifications() {
  try {
    const notifications = await Notifications.getPresentedNotificationsAsync();
    return notifications.length;
  } catch (error) {
    console.error("❌ Error getting pending notifications:", error);
    return 0;
  }
}

/**
 * Dismiss a notification
 */
export async function dismissNotification(notificationId: string) {
  try {
    await Notifications.dismissNotificationAsync(notificationId);
    console.log("✅ Notification dismissed:", notificationId);
  } catch (error) {
    console.error("❌ Error dismissing notification:", error);
  }
}

/**
 * Dismiss all notifications
 */
export async function dismissAllNotifications() {
  try {
    await Notifications.dismissAllNotificationsAsync();
    console.log("✅ All notifications dismissed");
  } catch (error) {
    console.error("❌ Error dismissing all notifications:", error);
  }
}
