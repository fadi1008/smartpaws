/**
 * Simple Cache System pour Signalements
 * 
 * Permet:
 * ✅ Éviter requêtes répétées pour même ID
 * ✅ Guard contre requêtes en boucle
 * ✅ Cache temps limité (5 min par défaut)
 * ✅ Pas besoin de React Query
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number; // Time to live en ms
}

class SimpleCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private loadingState = new Map<string, Promise<T>>();

  /**
   * Get from cache, ou load et cache
   * 
   * @param key - Cache key
   * @param loader - Async function to load data if not cached
   * @param ttl - Time to live en ms (default 5min)
   * @returns Data from cache or freshly loaded
   */
  async get(
    key: string,
    loader: () => Promise<T>,
    ttl: number = 5 * 60 * 1000 // 5 minutes
  ): Promise<T> {
    // ✅ Guard: Si déjà en cours de chargement, retourner promise existante
    if (this.loadingState.has(key)) {
      console.log(`⏳ [Cache] ${key}: déjà en cours de chargement, attendre...`);
      return this.loadingState.get(key)!;
    }

    // ✅ Check cache validity
    const cached = this.cache.get(key);
    if (cached) {
      const age = Date.now() - cached.timestamp;
      if (age < cached.ttl) {
        console.log(`✅ [Cache] ${key}: hit (${(age / 1000).toFixed(1)}s old)`);
        return cached.data;
      }
      console.log(`⚠️  [Cache] ${key}: expired (${(age / 1000).toFixed(1)}s old)`);
      this.cache.delete(key); // Remove stale entry
    }

    // ✅ Load and cache
    console.log(`🔄 [Cache] ${key}: loading...`);
    const promise = loader().then((data) => {
      this.cache.set(key, {
        data,
        timestamp: Date.now(),
        ttl,
      });
      this.loadingState.delete(key);
      console.log(`✅ [Cache] ${key}: cached`);
      return data;
    }).catch((error) => {
      this.loadingState.delete(key);
      console.error(`❌ [Cache] ${key}: load failed:`, error);
      throw error;
    });

    // ✅ Register loading promise to prevent duplicates
    this.loadingState.set(key, promise);
    return promise;
  }

  /**
   * Invalider un seul cache entry
   */
  invalidate(key: string): void {
    this.cache.delete(key);
    console.log(`🔄 [Cache] ${key}: invalidated`);
  }

  /**
   * Invalider tout le cache
   */
  invalidateAll(): void {
    this.cache.clear();
    this.loadingState.clear();
    console.log(`🔄 [Cache] All: cleared`);
  }

  /**
   * Get cache stats (debugging)
   */
  getStats() {
    return {
      size: this.cache.size,
      loading: this.loadingState.size,
      entries: Array.from(this.cache.keys()),
    };
  }
}

// ✅ Export singleton instances
export const signalementCache = new SimpleCache();
export const signalementDetailCache = new SimpleCache();
