import React, { useState } from "react";
import {
  View,
  FlatList,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  TextInput,
} from "react-native";
import { useTheme } from "../hooks";
import { useNotifications } from "../hooks/useNotifications";
import { NotificationItem } from "../components/NotificationItem";
import { Notification, NotificationType } from "../types";
import {
  ChevronLeft,
  Trash2,
  CheckCheck,
  Filter,
  Search,
} from "lucide-react-native";

interface NotificationHistoryScreenProps {
  navigation: any;
}

type SortOption = "date" | "type" | "status";

export default function NotificationHistoryScreen({
  navigation,
}: NotificationHistoryScreenProps) {
  const { colors } = useTheme();
  const {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    getSorted,
  } = useNotifications();

  const [selectedFilter, setSelectedFilter] = useState<NotificationType | "all">(
    "all"
  );
  const [sortBy, setSortBy] = useState<SortOption>("date");
  const [showFilters, setShowFilters] = useState(false);
  const [searchText, setSearchText] = useState("");

  // Filter and search notifications
  const filteredNotifications = notifications
    .filter((n) => (selectedFilter === "all" ? true : n.type === selectedFilter))
    .filter((n) =>
      searchText.length === 0
        ? true
        : n.title?.toLowerCase().includes(searchText.toLowerCase()) ||
          n.message.toLowerCase().includes(searchText.toLowerCase())
    );

  // Sort notifications
  const sortedNotifications = getSorted({
    field: sortBy,
    order: "desc",
  }).filter((n) => (selectedFilter === "all" ? true : n.type === selectedFilter));

  const handleNotificationPress = (notification: Notification) => {
    markAsRead(notification.id);
    // Could navigate to detail screen here
  };

  const renderEmptyState = () => (
    <View style={[styles.emptyState, { backgroundColor: colors.background }]}>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        Aucune notification
      </Text>
      <Text style={[styles.emptyMessage, { color: colors.textSecondary }]}>
        {selectedFilter === "all"
          ? "Vous êtes à jour avec vos notifications"
          : `Aucune notification de type ${selectedFilter}`}
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <ChevronLeft size={24} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <Text style={[styles.title, { color: colors.text }]}>
            Historique des notifications
          </Text>
          {unreadCount > 0 && (
            <View style={[styles.badge, { backgroundColor: colors.red }]}>
              <Text style={[styles.badgeText, { color: colors.background }]}>
                {unreadCount}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.headerActions}>
          {unreadCount > 0 && (
            <TouchableOpacity
              onPress={() => markAllAsRead()}
              style={styles.iconBtn}
            >
              <CheckCheck size={20} color={colors.primary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setShowFilters(!showFilters)}
            style={[
              styles.iconBtn,
              showFilters && { backgroundColor: colors.primary + "20" },
            ]}
          >
            <Filter size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View
        style={[
          styles.searchContainer,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Search size={18} color={colors.textSecondary} />
        <TextInput
          style={[
            styles.searchInput,
            {
              color: colors.text,
            },
          ]}
          placeholder="Rechercher..."
          placeholderTextColor={colors.textSecondary}
          value={searchText}
          onChangeText={setSearchText}
          editable={true}
        />
        {searchText && (
          <TouchableOpacity onPress={() => setSearchText("")}>
            <Text style={{ color: colors.primary, fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filters Section */}
      {showFilters && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[
            styles.filtersSection,
            {
              backgroundColor: colors.primary + "10",
              borderBottomColor: colors.border,
            },
          ]}
        >
          <View style={styles.filterRow}>
            {["all", "signalement", "adoption", "facture", "reclamation"].map(
              (type) => (
                <TouchableOpacity
                  key={type}
                  onPress={() =>
                    setSelectedFilter(type as NotificationType | "all")
                  }
                  style={[
                    styles.filterChip,
                    selectedFilter === type
                      ? { backgroundColor: colors.primary }
                      : {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                          borderWidth: 1,
                        },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedFilter === type
                        ? { color: colors.background }
                        : { color: colors.text },
                    ]}
                  >
                    {type === "all"
                      ? "Tous"
                      : type.charAt(0).toUpperCase() + type.slice(1)}
                  </Text>
                </TouchableOpacity>
              )
            )}
          </View>

          <View style={styles.filterRow}>
            {["date", "type", "status"].map((option) => (
              <TouchableOpacity
                key={option}
                onPress={() => setSortBy(option as SortOption)}
                style={[
                  styles.filterChip,
                  sortBy === option
                    ? { backgroundColor: colors.primary }
                    : {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                        borderWidth: 1,
                      },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    sortBy === option
                      ? { color: colors.background }
                      : { color: colors.text },
                  ]}
                >
                  {option === "date"
                    ? "Date"
                    : option === "type"
                      ? "Type"
                      : "Statut"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      {/* Notifications List */}
      {isLoading ? (
        <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : sortedNotifications.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={sortedNotifications}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <NotificationItem
              notification={item}
              onPress={() => handleNotificationPress(item)}
              onDelete={() => deleteNotification(item.id)}
              onMarkAsRead={() => markAsRead(item.id)}
            />
          )}
          scrollEnabled={true}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Footer Stats */}
      {sortedNotifications.length > 0 && (
        <View
          style={[
            styles.footer,
            {
              borderTopColor: colors.border,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            {filteredNotifications.length} notification
            {filteredNotifications.length > 1 ? "s" : ""} · {unreadCount} non lues
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 8,
  },
  headerContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
  },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeText: {
    fontWeight: "700",
    fontSize: 12,
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  iconBtn: {
    padding: 8,
    borderRadius: 8,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 8,
    marginVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  filtersSection: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    maxHeight: 100,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  listContent: {
    paddingVertical: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  emptyMessage: {
    fontSize: 13,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    alignItems: "center",
  },
  footerText: {
    fontSize: 12,
    fontWeight: "500",
  },
});
