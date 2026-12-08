/**
 * 📱 PushNotificationsInitializer Component
 * Wrapper component that initializes push notifications on app start
 */

import React from "react";
import { usePushNotifications } from "../hooks/usePushNotifications";

interface PushNotificationsInitializerProps {
  children: React.ReactNode;
}

export function PushNotificationsInitializer({
  children,
}: PushNotificationsInitializerProps) {
  // Initialize push notifications
  usePushNotifications();

  // Just render children - the hook handles all initialization
  return <>{children}</>;
}
