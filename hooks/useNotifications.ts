import { useEffect, useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { useNotificationContext } from "../services/NotificationContext";
import { notificationService } from "../services/api";
import { Notification } from "../types";

interface NotificationResponse {
  items: Notification[];
  total: number;
  skip: number;
  limit: number;
}

interface UnreadCountResponse {
  unread_count: number;
}

export function useNotifications() {
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();
  const context = useNotificationContext();
  const [isInitialized, setIsInitialized] = useState(false);

  // Fetch notifications list
  const notificationsQuery = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => notificationService.getAll(0, 50) as Promise<NotificationResponse>,
    enabled: isAuthenticated,
    staleTime: 1000 * 30, // 30 seconds - reduce backend pressure
    refetchInterval: context.isNotificationCenterOpen ? 1000 * 10 : 1000 * 30, // Poll every 10s if open, 30s if closed
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  }) as any;

  const notificationsData: NotificationResponse = (notificationsQuery.data ?? { items: [], total: 0, skip: 0, limit: 50 }) as NotificationResponse;
  const isLoadingNotifications = notificationsQuery.isPending;
  const notificationsError = notificationsQuery.error;
  const refetchNotifications = notificationsQuery.refetch;

  // NOTE: We avoid a separate unread count polling endpoint to reduce load.
  // The `/notifications` list already returns `unread_count` so we reuse that value.
  const unreadCountData: UnreadCountResponse = { unread_count: (notificationsQuery.data as any)?.unread_count ?? 0 } as UnreadCountResponse;

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      notificationService.markAsRead(notificationId),
    onSuccess: (_: void, notificationId: string) => {
      // Optimistically update context
      context.markAsRead(notificationId);
      // Refetch list
      refetchNotifications();
      // Invalidate queries for this user
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
  }) as any;

  // Mark all as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      context.markAllAsRead();
      refetchNotifications();
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
  }) as any;

  // Delete notification mutation
  const deleteNotificationMutation = useMutation({
    mutationFn: (notificationId: string) =>
      notificationService.delete(notificationId),
    onSuccess: (_: void, notificationId: string) => {
      context.deleteNotification(notificationId);
      refetchNotifications();
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
  }) as any;

  // Initialize context with fetched data
  useEffect(() => {
    if (notificationsData.items && isAuthenticated && !isInitialized) {
      const items = Array.isArray(notificationsData.items)
        ? notificationsData.items
        : notificationsData.items || [];

      items.forEach((notification: Notification) => {
        context.addNotification(notification);
      });
      setIsInitialized(true);
    }
  }, [notificationsData, isAuthenticated, isInitialized, context]);

  // Sync server unread count into the hook result (avoid separate polling)
  useEffect(() => {
    // noop: we intentionally do not mutate context here; callers should read `unreadCount` from this hook
  }, [notificationsData]);

  // Force invalidation and refetch of notifications
  const invalidateAndRefetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    await refetchNotifications();
  }, [queryClient, refetchNotifications, user?.id]);

  return {
    // Data
    notifications: context.notifications,
    unreadCount: (notificationsData && (notificationsData as any).unread_count) ?? context.unreadCount,
    isLoading: isLoadingNotifications,
    error: notificationsError,

    // Methods
    markAsRead: (id: string) => markAsReadMutation.mutate(id),
    markAllAsRead: () => markAllAsReadMutation.mutate(),
    deleteNotification: (id: string) => deleteNotificationMutation.mutate(id),
    refetch: refetchNotifications,
    invalidateAndRefetch, // Force cache invalidation + refetch

    // Filtered/Sorted methods
    getFiltered: (filter: any) => context.filteredNotifications(filter),
    getSorted: (sort: any) => context.getSorted(sort),

    // Advanced filtering methods
    getRoleBasedNotifications: (role?: string) => context.getRoleBasedNotifications(role),
    getGeolocationNotifications: (maxDistanceKm?: number) => context.getGeolocationNotifications(maxDistanceKm),
    getGroupedNotifications: () => context.getGroupedNotifications(),

    // UI State
    isNotificationCenterOpen: context.isNotificationCenterOpen,
    setIsNotificationCenterOpen: context.setIsNotificationCenterOpen,

    // Mutations state
    isMarkingAsRead: markAsReadMutation.isPending,
    isMarkingAllAsRead: markAllAsReadMutation.isPending,
    isDeleting: deleteNotificationMutation.isPending,
  };
}
