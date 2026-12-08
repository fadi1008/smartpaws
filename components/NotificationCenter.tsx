import React, { useState, useMemo } from "react";
import {
  View,
  Modal,
  ScrollView,
  TouchableOpacity,
  Text,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Animated,
} from "react-native";
import {
  X,
  CheckCheck,
  Clock,
  Zap,
  AlertTriangle,
  Heart,
  FileText,
  AlertCircle,
} from "lucide-react-native";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import { useNotifications } from "../hooks/useNotifications";
import { NotificationItem } from "./NotificationItem";
import { Notification, NotificationType } from "../types";

interface NotificationCenterProps {
  visible: boolean;
  onClose: () => void;
  onNotificationPress?: (notification: Notification) => void;
}

type SortOption = "date" | "type" | "priority";
type NotificationTypeFilter = NotificationType | "all";

export function NotificationCenter({
  visible,
  onClose,
  onNotificationPress,
}: NotificationCenterProps) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  // ✅ Removed all filters - show all notifications
  const filteredAndSortedNotifications = useMemo(() => {
    // Sort by date (newest first)
    return [...notifications].sort((a, b) => {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [notifications]);

  const handleDeleteNotification = (id: string) => {
    deleteNotification(id);
  };

  const handleMarkAsRead = (id: string) => {
    markAsRead(id);
  };

  const renderEmptyState = () => (
    <View style={[styles.emptyState, { backgroundColor: colors.background }]}>
      <Clock size={48} color={colors.textSecondary} />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        Aucune notification
      </Text>
      <Text style={[styles.emptyMessage, { color: colors.textSecondary }]}>
        Vous êtes à jour avec vos notifications
      </Text>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      {/* Overlay */}
      <TouchableOpacity
        style={[styles.overlay, { backgroundColor: colors.background + "dd" }]}
        activeOpacity={1}
        onPress={onClose}
      />

      {/* Notification Center Modal */}
      <View
        style={[
          styles.modal,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
          },
        ]}
      >
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <Text style={[styles.title, { color: colors.text }]}>
              🔔 Notifications
            </Text>
            {unreadCount > 0 && (
              <View
                style={[
                  styles.badgeSmall,
                  { backgroundColor: colors.red },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: colors.background },
                  ]}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.headerActions}>
            {unreadCount > 0 && (
              <TouchableOpacity
                onPress={() => markAllAsRead()}
                style={[
                  styles.iconBtn,
                  { backgroundColor: colors.primary + "15" },
                ]}
                activeOpacity={0.7}
              >
                <CheckCheck size={18} color={colors.primary} />
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.7}>
              <X size={18} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Notifications List */}
        {isLoading ? (
          <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : filteredAndSortedNotifications.length === 0 ? (
          renderEmptyState()
        ) : (
          <FlatList
            data={filteredAndSortedNotifications}
            keyExtractor={(item, index) => `${item.id}-${index}`}
            renderItem={({ item }) => (
              <NotificationItem
                notification={item}
                onPress={() => {
                  handleMarkAsRead(item.id);
                  onNotificationPress?.(item);
                  onClose();
                }}
                onMarkAsRead={() => handleMarkAsRead(item.id)}
                onDelete={() => handleDeleteNotification(item.id)}
              />
            )}
            scrollEnabled={true}
            style={{ flex: 1 }}
            contentContainerStyle={{paddingBottom: 16}}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modal: {
    position: "absolute",
    top: "5%",
    right: "2%",
    bottom: "5%",
    width: "96%",
    maxWidth: 500,
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "column",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
  },
  badgeSmall: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  filtersSection: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  filterGroup: {
    gap: 8,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  filterScroll: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "500",
  },
  statusFilters: {
    flexDirection: "row",
    gap: 8,
  },
  statusChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  sortFilters: {
    flexDirection: "row",
    gap: 8,
  },
  sortChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  sortChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  geoFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  geoFilterText: {
    fontSize: 12,
    fontWeight: "500",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
});
