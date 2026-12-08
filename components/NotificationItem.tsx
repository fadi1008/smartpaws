import React, { useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import {
  Bell,
  AlertTriangle,
  Heart,
  MessageSquare,
  FileText,
  CheckCircle2,
  X,
  ChevronRight,
  MapPin,
  Clock,
  Check,
  AlertCircle,
} from "lucide-react-native";
import { useTheme } from "../hooks";
import { Notification } from "../types";

interface NotificationItemProps {
  notification: Notification;
  onPress: () => void;
  onDelete?: () => void;
  onMarkAsRead?: () => void;
}

export function NotificationItem({
  notification,
  onPress,
  onDelete,
  onMarkAsRead,
}: NotificationItemProps) {
  const { colors } = useTheme();

  // Get icon based on notification type
  const getIcon = () => {
    const iconProps = { size: 20, strokeWidth: 2 };
    switch (notification.type) {
      case "signalement":
        return <AlertTriangle {...iconProps} color="#FF8C42" />;
      case "adoption":
        return <Heart {...iconProps} color={colors.red} />;
      case "facture":
        return <FileText {...iconProps} color={colors.blue || "#3B82F6"} />;
      case "reclamation":
        return <AlertCircle {...iconProps} color={colors.red} />;
      case "message":
        return <MessageSquare {...iconProps} color={colors.primary} />;
      case "alert":
        return <AlertTriangle {...iconProps} color={colors.red} />;
      case "system":
        return <CheckCircle2 {...iconProps} color={colors.primary} />;
      default:
        return <Bell {...iconProps} color={colors.primary} />;
    }
  };

  // Get badge color based on priority
  const getPriorityColor = () => {
    switch (notification.priority) {
      case "critical":
        return colors.red;
      case "high":
        return "#FF8C42";
      case "normal":
        return colors.yellow;
      case "low":
      default:
        return colors.green;
    }
  };

  // Get type color
  const getTypeColor = () => {
    switch (notification.type) {
      case "signalement":
        return "#FF8C42";
      case "adoption":
        return colors.red;
      case "facture":
        return colors.blue || "#3B82F6";
      case "reclamation":
        return colors.red;
      case "message":
        return colors.primary;
      case "alert":
        return colors.red;
      case "system":
        return colors.primary;
      default:
        return colors.primary;
    }
  };

  // Format time
  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins}m`;
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;

    return date.toLocaleDateString("fr-TN");
  };

  const typeColor = getTypeColor();

  return (
    <TouchableOpacity
      onPress={() => {
        onMarkAsRead?.();
        onPress();
      }}
      activeOpacity={0.6}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: notification.read
              ? colors.surface
              : colors.primary + "08",
            borderLeftColor: typeColor,
          },
        ]}
      >
        {/* Icon */}
        <View
          style={[
            styles.iconContainer,
            {
              backgroundColor: typeColor + "15",
            },
          ]}
        >
          {getIcon()}
        </View>

        {/* Content */}
        <View style={styles.content}>
          <View style={styles.header}>
            <Text
              style={[
                styles.title,
                {
                  color: colors.text,
                  fontWeight: notification.read ? "500" : "700",
                  flex: 1,
                },
              ]}
              numberOfLines={1}
            >
              {notification.title || notification.type?.charAt(0).toUpperCase() + notification.type?.slice(1)}
            </Text>
            {!notification.read && (
              <View
                style={[
                  styles.unreadDot,
                  { backgroundColor: colors.primary },
                ]}
              />
            )}
          </View>

          <Text
            style={[
              styles.message,
              {
                color: colors.textSecondary,
              },
            ]}
            numberOfLines={2}
          >
            {notification.message}
          </Text>

          {/* Geolocation info if available */}
          {notification.geolocation && (
            <View style={styles.geoContainer}>
              <MapPin size={12} color={colors.textSecondary} />
              <Text
                style={[
                  styles.geoInfo,
                  { color: colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                {notification.geolocation.city} {notification.geolocation.distance_km ? `• ${notification.geolocation.distance_km.toFixed(1)}km` : ""}
              </Text>
            </View>
          )}

          <View style={styles.footer}>
            <View style={styles.timeContainer}>
              <Clock size={11} color={colors.textSecondary} />
              <Text
                style={[
                  styles.time,
                  {
                    color: colors.textSecondary,
                  },
                ]}
              >
                {formatTime(notification.created_at)}
              </Text>
            </View>
            {notification.type && (
              <Text
                style={[
                  styles.type,
                  {
                    color: typeColor,
                    borderColor: typeColor,
                  },
                ]}
              >
                {notification.type.charAt(0).toUpperCase() +
                  notification.type.slice(1)}
              </Text>
            )}
          </View>
        </View>

        {/* Action buttons */}
        <View style={styles.actions}>
          {!notification.read && onMarkAsRead && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onMarkAsRead?.();
              }}
              style={[styles.actionBtn, { backgroundColor: colors.primary + "20" }]}
            >
              <Check size={14} color={colors.primary} />
            </TouchableOpacity>
          )}
          {onDelete && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              style={[styles.actionBtn, { backgroundColor: colors.red + "20" }]}
            >
              <X size={14} color={colors.red} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginHorizontal: 8,
    marginVertical: 6,
    borderRadius: 12,
    borderLeftWidth: 4,
    alignItems: "flex-start",
    gap: 12,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  content: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    fontSize: 13,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  message: {
    fontSize: 12,
    lineHeight: 16,
  },
  geoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  geoInfo: {
    fontSize: 10,
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 4,
  },
  timeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  time: {
    fontSize: 10,
  },
  type: {
    fontSize: 9,
    fontWeight: "600",
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
});
