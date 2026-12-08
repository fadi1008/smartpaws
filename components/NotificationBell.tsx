import React, { useEffect, useRef } from "react";
import {
  View,
  Animated,
  TouchableOpacity,
  Text,
  StyleSheet,
} from "react-native";
import { Bell } from "lucide-react-native";
import { useTheme } from "../hooks";
import { useNotifications } from "../hooks/useNotifications";

interface NotificationBellProps {
  onPress?: () => void;
  size?: number;
}

export function NotificationBell({ onPress, size = 24 }: NotificationBellProps) {
  const { colors } = useTheme();
  const { unreadCount, isLoading } = useNotifications();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  // Subtle animation when unread count changes
  useEffect(() => {
    if (unreadCount > 0) {
      // Play a subtle pulse animation
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.15,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [unreadCount, scaleAnim]);

  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.container}
      activeOpacity={0.7}
    >
      <Animated.View
        style={[
          styles.bellIcon,
          {
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        <Bell size={size} color={colors.primary} strokeWidth={2} />
      </Animated.View>

      {/* Badge for unread count */}
      {unreadCount > 0 && (
        <Animated.View
          style={[
            styles.badge,
            {
              backgroundColor: colors.red,
              opacity: opacityAnim,
            },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              {
                color: colors.background,
                fontSize: unreadCount > 99 ? 9 : 11,
              },
            ]}
            numberOfLines={1}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </Text>
        </Animated.View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  bellIcon: {
    justifyContent: "center",
    alignItems: "center",
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: "#fff",
  },
  badgeText: {
    fontWeight: "700",
    textAlign: "center",
  },
});
