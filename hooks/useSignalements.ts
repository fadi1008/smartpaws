import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { signalementService } from '../services/api';
import { Signalement } from '../types';

interface PaginatedResponse<T> {
  items: T[];
  total: number;
}

// ============================================================
// Query Keys
// ============================================================
export const signalementKeys = {
  all: ['signalements'] as const,
  lists: () => [...signalementKeys.all, 'list'] as const,
  list: (filters: any) => [...signalementKeys.lists(), { ...filters }] as const,
  details: () => [...signalementKeys.all, 'detail'] as const,
  detail: (id: string) => [...signalementKeys.details(), id] as const,
  pending: () => [...signalementKeys.all, 'pending'] as const,
  userSignalements: (userId: string) => [...signalementKeys.all, 'user', userId] as const,
};

// ============================================================
// Hooks pour Signalements
// ============================================================

/**
 * Hook pour récupérer la liste des signalements avec pagination et cache
 * 
 * Features:
 * - Cache 5 minutes
 * - Pagination automatique
 * - Retry 3x avec backoff exponentiel  
 * - Données légères (sans images complètes)
 */
export const useSignalementsList = (
  skip: number = 0,
  limit: number = 20
) => {
  return useQuery<PaginatedResponse<Signalement>>({
    queryKey: signalementKeys.list({ skip, limit }),
    queryFn: async (): Promise<PaginatedResponse<Signalement>> => {
      console.log(`🔄 Fetching signalements (skip=${skip}, limit=${limit})`);
      try {
        const data = await signalementService.getAll({ skip, limit }) as Signalement[] | PaginatedResponse<Signalement>;
        if (Array.isArray(data)) {
          return {
            items: data,
            total: data.length,
          };
        }
        return {
          items: data.items || [],
          total: data.total || 0,
        };
      } catch (error) {
        console.error('❌ Error fetching signalements list:', error);
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes in memory (was cacheTime)
    retry: 3,
    retryDelay: (attemptIndex: number) => Math.min(1000 * Math.pow(2, attemptIndex), 30000),
  });
};

/**
 * Hook pour récupérer les détails d'un signalement avec ses images
 * 
 * Features:
 * - Cache 30 minutes
 * - Charge images complètes SEULEMENT au détail
 * - Retry automatique
 * - Désactive requête si pas de ID
 */
export const useSignalementDetail = (
  signalementId: string | null | undefined
) => {
  return useQuery<Signalement>({
    queryKey: signalementKeys.detail(signalementId || ''),
    queryFn: async (): Promise<Signalement> => {
      if (!signalementId) throw new Error('No signalement ID provided');
      
      console.log(`📦 Fetching signalement detail: ${signalementId}`);
      try {
        const data = await signalementService.getById(signalementId);
        console.log(`✅ Loaded ${data.images_urls?.length || 0} images for signalement`);
        return data;
      } catch (error) {
        console.error(`❌ Error fetching signalement ${signalementId}:`, error);
        throw error;
      }
    },
    enabled: !!signalementId, // Ne pas fetch si pas de ID
    staleTime: 30 * 60 * 1000, // 30 minutes
    gcTime: 60 * 60 * 1000, // 1 hour in memory (was cacheTime)
    retry: 3,
    retryDelay: (attemptIndex: number) => Math.min(1000 * Math.pow(2, attemptIndex), 30000),
  });
};

/**
 * Hook pour les signalements en attente avec pagination
 * 
 * Utilisé par page "En attente" pour filtrer automatiquement
 */
export const usePendingSignalements = (
  skip: number = 0,
  limit: number = 20
) => {
  return useQuery<PaginatedResponse<Signalement>>({
    queryKey: [...signalementKeys.pending(), { skip, limit }],
    queryFn: async (): Promise<PaginatedResponse<Signalement>> => {
      console.log(`⏳ Fetching pending signalements...`);
      try {
        const data = await signalementService.getAll({ skip, limit }) as Signalement[] | PaginatedResponse<Signalement>;
        const signalementList = Array.isArray(data) ? data : (data.items || []);
        const pending = signalementList.filter((s: Signalement) => s.status === 'En attente');
        
        return {
          items: pending,
          total: Array.isArray(data) ? pending.length : (data.total || pending.length),
        };
      } catch (error) {
        console.error('❌ Error fetching pending signalements:', error);
        throw error;
      }
    },
    staleTime: 3 * 60 * 1000, // 3 minutes (plus frais que liste)
    gcTime: 10 * 60 * 1000, // (was cacheTime)
    retry: 3,
  });
};

/**
 * Hook pour les signalements d'un utilisateur
 */
export const useUserSignalements = (
  userId: string | null | undefined,
  skip: number = 0,
  limit: number = 20
) => {
  return useQuery<PaginatedResponse<Signalement>>({
    queryKey: signalementKeys.userSignalements(userId || ''),
    queryFn: async (): Promise<PaginatedResponse<Signalement>> => {
      if (!userId) throw new Error('No user ID provided');
      
      console.log(`👤 Fetching signalements for user ${userId}...`);
      try {
        const data = await signalementService.getAll({ skip, limit }) as Signalement[] | PaginatedResponse<Signalement>;
        const signalementList = Array.isArray(data) ? data : (data.items || []);
        const userSignals = signalementList.filter((s: Signalement) => s.reporter_id === userId);
        
        return {
          items: userSignals,
          total: Array.isArray(data) ? userSignals.length : (data.total || userSignals.length),
        };
      } catch (error) {
        console.error(`❌ Error fetching user signalements:`, error);
        throw error;
      }
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000, // (was cacheTime)
    retry: 3,
  });
};

// ============================================================
// Mutations
// ============================================================

export const useCreateSignalement = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Partial<Signalement>) => {
      console.log('📝 Creating signalement...', data);
      return signalementService.create(data);
    },
    onSuccess: () => {
      console.log('✅ Signalement created');
      // Invalider le cache des listes pour que les données fraiches soient chargées
      queryClient.invalidateQueries({
        queryKey: signalementKeys.lists(),
      });
    },
    onError: (error: any) => {
      console.error('❌ Create error:', error);
    },
  });
};

export const useUpdateSignalement = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Signalement>;
    }) => {
      console.log(`📝 Updating signalement ${id}...`);
      return signalementService.update(id, data);
    },
    onSuccess: (updatedSignalement: Signalement, { id }: { id: string }) => {
      console.log(`✅ Signalement ${id} updated`);
      
      // Update the detail query cache
      queryClient.setQueryData(
        signalementKeys.detail(id),
        updatedSignalement
      );
      
      // Invalidate lists to refresh if needed
      queryClient.invalidateQueries({
        queryKey: signalementKeys.lists(),
      });
    },
    onError: (error: any) => {
      console.error('❌ Update error:', error);
    },
  });
};

export const useDeleteSignalement = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      console.log(`🗑️  Deleting signalement ${id}...`);
      return signalementService.delete(id);
    },
    onSuccess: (_: void, id: string) => {
      console.log(`✅ Signalement ${id} deleted`);
      
      // Remove from cache
      queryClient.removeQueries({
        queryKey: signalementKeys.detail(id),
      });
      
      // Invalidate lists
      queryClient.invalidateQueries({
        queryKey: signalementKeys.lists(),
      });
    },
    onError: (error: any) => {
      console.error('❌ Delete error:', error);
    },
  });
};

/**
 * Hook pour uploader des images
 * 
 * Retourne URLs des images uploadées
 */
export const useUploadImages = () => {
  return useMutation({
    mutationFn: async ({
      signalementId,
      imageUris,
    }: {
      signalementId: string;
      imageUris: string[];
    }) => {
      console.log(`📸 Uploading ${imageUris.length} images...`);
      return signalementService.uploadImages(signalementId, imageUris);
    },
    onSuccess: (urls: string[]) => {
      console.log(`✅ Uploaded ${urls.length} images successfully`);
    },
    onError: (error: any) => {
      console.error('❌ Upload error:', error);
    },
  });
};

// ============================================================
// Cache Management Utilities
// ============================================================

/**
 * Utility pour invalider tout le cache des signalements
 * Utilisé après sync, logout, etc.
 */
export const useInvalidateSignalementCache = () => {
  const queryClient = useQueryClient();
  
  return () => {
    console.log('🔄 Invalidating all signalement caches...');
    queryClient.invalidateQueries({
      queryKey: signalementKeys.all,
    });
  };
};

/**
 * Utility pour pré-charger les détails d'un signalement
 * Utilisé quand l'utilisateur scroll sur une liste (prefetch)
 */
export const usePrefetchSignalementDetail = () => {
  const queryClient = useQueryClient();
  
  return (signalementId: string) => {
    queryClient.prefetchQuery({
      queryKey: signalementKeys.detail(signalementId),
      queryFn: async () => {
        const data = await signalementService.getById(signalementId);
        return data;
      },
      staleTime: 30 * 60 * 1000,
    });
  };
};
