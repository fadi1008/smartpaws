import { QueryClient } from '@tanstack/react-query';

/**
 * Custom QueryClient Configuration
 * 
 * Optimized for mobile app with:
 * - Aggressive caching for slow networks
 * - Automatic garbage collection
 * - Custom retry strategy
 * - Background refetching
 */

const queryConfig = {
  defaultOptions: {
    queries: {
      // ✅ Network resilience
      retry: 3,
      retryDelay: (attemptIndex: number) => {
        // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
        return Math.min(1000 * Math.pow(2, attemptIndex), 30000);
      },

      // ✅ Caching strategy
      staleTime: 5 * 60 * 1000, // Default 5 min (can override per query)
      gcTime: 10 * 60 * 1000, // Keep 10 min in memory after last subscriber (was cacheTime)
      
      // ✅ Refetch strategy 
      refetchOnMount: 'stale' as const, // Re-fetch only if stale
      refetchOnWindowFocus: 'stale' as const,
      refetchOnReconnect: 'stale' as const,
      
      // ✅ Update behavior
      notifyOnChangeProps: ['data', 'error'] as const,
    },
    mutations: {
      // ✅ Mutations also retry on network errors
      retry: 1,
      retryDelay: 1000,
    },
  },
};

export const queryClient = new QueryClient(queryConfig);

/**
 * Custom hooks for cache management
 */

export const CacheConfig = {
  // ✅ Cache durations
  STALE_TIME_SHORT: 1 * 60 * 1000, // 1 minute - for urgent data
  STALE_TIME_NORMAL: 5 * 60 * 1000, // 5 minutes - default  
  STALE_TIME_LONG: 30 * 60 * 1000, // 30 minutes - for detail views
  
  // ✅ Cache duration in memory
  CACHE_TIME_SHORT: 3 * 60 * 1000, // 3 minutes
  CACHE_TIME_NORMAL: 10 * 60 * 1000, // 10 minutes
  CACHE_TIME_LONG: 60 * 60 * 1000, // 1 hour

  // ✅ Request timeouts
  TIMEOUT_SHORT: 5000, // 5s for lightweight requests
  TIMEOUT_NORMAL: 15000, // 15s for normal requests
  TIMEOUT_LONG: 60000, // 60s for uploads with large files
};
