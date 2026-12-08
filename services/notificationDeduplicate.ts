/**
 * 🔄 Notification Deduplication Service
 * 
 * Prevents duplicate notification processing by tracking:
 * 1. notification_id - from backend
 * 2. signalement_id - related resource
 * 3. timestamp-based dequeue (3 seconds window)
 */

interface ProcessedNotification {
  notificationId: string;
  signalementId?: string;
  timestamp: number;
}

class NotificationDeduplicateService {
  private processedNotifications: Map<string, ProcessedNotification> = new Map();
  private readonly DEDUP_WINDOW_MS = 3000; // 3 second window for duplicates

  /**
   * Check if notification was already processed
   * Returns true if it's a duplicate, false if it's new
   */
  isDuplicate(notificationId: string, signalementId?: string): boolean {
    const key = signalementId ? `sig_${signalementId}` : `not_${notificationId}`;
    const existing = this.processedNotifications.get(key);

    if (!existing) {
      return false;
    }

    // Check if still within dedup window
    const timeSinceProcessed = Date.now() - existing.timestamp;
    if (timeSinceProcessed < this.DEDUP_WINDOW_MS) {
      console.log(`🚫 Duplicate notification blocked: ${key} (${timeSinceProcessed}ms ago)`);
      return true;
    }

    // Outside window, treat as new
    return false;
  }

  /**
   * Mark notification as processed
   */
  markAsProcessed(notificationId: string, signalementId?: string): void {
    const key = signalementId ? `sig_${signalementId}` : `not_${notificationId}`;
    this.processedNotifications.set(key, {
      notificationId,
      signalementId,
      timestamp: Date.now(),
    });
  }

  /**
   * Clean up old entries (call periodically or before important operations)
   */
  cleanup(): void {
    const now = Date.now();
    const toDelete: string[] = [];

    this.processedNotifications.forEach((value, key) => {
      if (now - value.timestamp > this.DEDUP_WINDOW_MS * 2) {
        toDelete.push(key);
      }
    });

    toDelete.forEach((key) => this.processedNotifications.delete(key));
    if (toDelete.length > 0) {
      console.log(`🧹 Cleaned up ${toDelete.length} old notification entries`);
    }
  }

  /**
   * Reset all deduplication tracking (useful for logout)
   */
  reset(): void {
    this.processedNotifications.clear();
    console.log("🔄 Notification deduplication cache cleared");
  }

  /**
   * Get stats for debugging
   */
  getStats() {
    return {
      trackedNotifications: this.processedNotifications.size,
      dedupWindowMs: this.DEDUP_WINDOW_MS,
    };
  }
}

// Singleton instance
export const notificationDeduplicateService = new NotificationDeduplicateService();
