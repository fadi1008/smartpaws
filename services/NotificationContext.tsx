import React, { createContext, useState, useContext, useCallback, useEffect } from "react";
import { Notification, NotificationType } from "../types";
import { useAuth } from "../hooks/useAuth";

export interface NotificationFilter {
  type?: NotificationType;
  read?: boolean;
  priority?: "low" | "normal" | "high" | "critical";
  sender_role?: "benevole" | "association" | "admin";
  tags?: string[];
  dateFrom?: Date;
  dateTo?: Date;
}

export interface NotificationSortOption {
  field: "date" | "type" | "status" | "priority";
  order: "asc" | "desc";
}

export interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  
  // State management
  addNotification: (notification: Notification) => void;
  removeNotification: (id: string) => void;
  updateNotification: (id: string, updates: Partial<Notification>) => void;
  
  // Actions
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  
  // Fetching
  fetchNotifications: (skip?: number, limit?: number) => Promise<void>;
  fetchUnreadCount: () => Promise<void>;
  
  // Filtering & Sorting
  filteredNotifications: (filter?: NotificationFilter) => Notification[];
  sortedNotifications: (sort?: NotificationSortOption) => Notification[];
  getSorted: (sort?: NotificationSortOption) => Notification[];
  
  // Advanced filtering (role-based)
  getRoleBasedNotifications: (role?: string) => Notification[];
  getGeolocationNotifications: (maxDistanceKm?: number) => Notification[];
  getGroupedNotifications: () => any[];
  
  // UI State
  isNotificationCenterOpen: boolean;
  setIsNotificationCenterOpen: (open: boolean) => void;
}

export const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);

  // Add a new notification
  const addNotification = useCallback((notification: Notification) => {
    setNotifications((prev) => {
      // ✅ Check if notification already exists to prevent duplicates
      if (prev.some((n) => n.id === notification.id)) {
        return prev; // Don't add duplicate
      }
      return [notification, ...prev];
    });
    if (!notification.read) {
      setUnreadCount((prev) => prev + 1);
    }
  }, []);

  // Remove a notification
  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => {
      const notification = prev.find((n) => n.id === id);
      if (notification && !notification.read) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      return prev.filter((n) => n.id !== id);
    });
  }, []);

  // Update a notification
  const updateNotification = useCallback(
    (id: string, updates: Partial<Notification>) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, ...updates } : n))
      );
    },
    []
  );

  // Mark as read (API call handled in hook)
  const markAsRead = useCallback((id: string) => {
    updateNotification(id, { read: true });
    setUnreadCount((prev) => Math.max(0, prev - 1));
    return Promise.resolve();
  }, [updateNotification]);

  // Mark all as read (API call handled in hook)
  const markAllAsRead = useCallback(() => {
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read: true }))
    );
    setUnreadCount(0);
    return Promise.resolve();
  }, []);

  // Delete notification (API call handled in hook)
  const deleteNotification = useCallback((id: string) => {
    removeNotification(id);
    return Promise.resolve();
  }, [removeNotification]);

  // Fetch notifications (API call handled in hook)
  const fetchNotifications = useCallback(async (skip = 0, limit = 50) => {
    if (!isAuthenticated) return;
    // API call handled in useNotifications hook
  }, [isAuthenticated]);

  // Fetch unread count (API call handled in hook)
  const fetchUnreadCount = useCallback(async () => {
    if (!isAuthenticated) return;
    // API call handled in useNotifications hook
  }, [isAuthenticated]);

  // Filter notifications
  const filteredNotifications = useCallback(
    (filter?: NotificationFilter) => {
      if (!filter) return notifications;
      
      return notifications.filter((notification) => {
        if (filter.type && notification.type !== filter.type) return false;
        if (filter.read !== undefined && notification.read !== filter.read) return false;
        if (filter.priority && notification.priority !== filter.priority) return false;
        return true;
      });
    },
    [notifications]
  );

  // Sort notifications
  const sortedNotifications = useCallback(
    (sort?: NotificationSortOption) => {
      const toSort = [...notifications];
      
      if (!sort) {
        // Default: sort by date (newest first)
        return toSort.sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }

      switch (sort.field) {
        case "date":
          return toSort.sort((a, b) => {
            const aDate = new Date(a.created_at).getTime();
            const bDate = new Date(b.created_at).getTime();
            return sort.order === "asc" ? aDate - bDate : bDate - aDate;
          });
        case "type":
          return toSort.sort((a, b) => {
            const aType = a.type || "";
            const bType = b.type || "";
            return sort.order === "asc"
              ? aType.localeCompare(bType)
              : bType.localeCompare(aType);
          });
        case "status":
          return toSort.sort((a, b) => {
            const aRead = a.read ? 1 : 0;
            const bRead = b.read ? 1 : 0;
            return sort.order === "asc" ? aRead - bRead : bRead - aRead;
          });
        case "priority":
          const priorityOrder = { critical: 0, high: 1, normal: 2, low: 3 };
          return toSort.sort((a, b) => {
            const aPriority = priorityOrder[a.priority as keyof typeof priorityOrder] ?? 2;
            const bPriority = priorityOrder[b.priority as keyof typeof priorityOrder] ?? 2;
            return sort.order === "asc" ? aPriority - bPriority : bPriority - aPriority;
          });
        default:
          return toSort;
      }
    },
    [notifications]
  );

  // Sort notifications (alias for compatibility)
  const getSorted = useCallback(
    (sort?: NotificationSortOption) => sortedNotifications(sort),
    [sortedNotifications]
  );

  // Get notifications by user role
  const getRoleBasedNotifications = useCallback(
    (role?: string) => {
      const userRole = role || user?.role || "visitor";
      
      switch (userRole) {
        case "benevole":
          return notifications.filter((n) =>
            ["signalement", "adoption", "reclamation", "system", "geolocation", "match"].includes(n.type)
          );
        case "association":
          return notifications.filter((n) =>
            ["signalement", "facture", "adoption", "system", "message", "reclamation"].includes(n.type) &&
            (!n.sender_role || ["benevole", "association"].includes(n.sender_role))
          );
        case "admin":
          return notifications; // Admins see all
        case "visitor":
          return notifications.filter((n) => ["system", "alert"].includes(n.type));
        default:
          return notifications;
      }
    },
    [notifications, user]
  );

  // Get geolocation-based notifications
  const getGeolocationNotifications = useCallback(
    (maxDistanceKm = 10) => {
      return notifications.filter((n) =>
        n.geolocation && (n.geolocation.distance_km ?? 0) <= maxDistanceKm
      );
    },
    [notifications]
  );

  // Get grouped notifications
  const getGroupedNotifications = useCallback(() => {
    const grouped: { [key: string]: Notification[] } = {};
    
    notifications.forEach((notif) => {
      const key = `${notif.type}-${notif.sender_id || "system"}`;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(notif);
    });
    
    return Object.values(grouped).map((group) => ({
      ...group[0],
      is_grouped: group.length > 1,
      grouped_count: group.length,
      grouped_items: group,
    }));
  }, [notifications]);

  const value: NotificationContextType = {
    notifications,
    unreadCount,
    isLoading,
    error,
    addNotification,
    removeNotification,
    updateNotification,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    fetchNotifications,
    fetchUnreadCount,
    filteredNotifications,
    sortedNotifications,
    getSorted,
    getRoleBasedNotifications,
    getGeolocationNotifications,
    getGroupedNotifications,
    isNotificationCenterOpen,
    setIsNotificationCenterOpen,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationContext() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      "useNotificationContext must be used within NotificationProvider"
    );
  }
  return context;
}
