/**
 * useHomeData Hook
 * 
 * Manages all data fetching and business logic for HomeScreen
 * Keeps HomeScreen focused on UI only (Clean Architecture)
 */

import { useState, useEffect } from "react";
import { signalementService, adoptionService, animalService } from "../services/api";
import { Signalement, Animal, Adoption, AdoptionStatusEnum } from "../types";

// Utilities
const normalizeResponse = <T,>(response: any): T[] => {
  if (Array.isArray(response)) return response;
  if (response?.items && Array.isArray(response.items)) return response.items;
  return [];
};

interface UseHomeDataReturn {
  signalements: Signalement[];
  animals: Animal[];
  adoptions: Adoption[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Fetch all home screen data
 * Handles errors gracefully and normalizes API responses
 * ✅ Visiteurs (non-authentifiés) peuvent charger les données publiques
 */
export function useHomeData(): UseHomeDataReturn {
  const [signalements, setSignalements] = useState<Signalement[]>([]);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [adoptions, setAdoptions] = useState<Adoption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch all data sequentially to avoid a burst of heavy requests on screen mount.
      // ✅ Visiteurs peuvent lire les données publiques (pas de token requis)
      const signRes = await signalementService
        .getAll({ skip: 0, limit: 10 })
        .catch((err) => {
          console.error("Signalement API error:", err);
          return { items: [] };
        });

      const animalsRes = await animalService
        .getAll({ skip: 0, limit: 10 })
        .catch((err) => {
          console.error("Animals API error:", err);
          return { items: [] };
        });

      const adoptionsRes = await adoptionService
        .getAll({ skip: 0, limit: 10 })
        .catch((err) => {
          console.error("Adoptions API error:", err);
          return { items: [] };
        });

      // Normalize API responses
      const signalementData = normalizeResponse<Signalement>(signRes);
      const animalData = normalizeResponse<Animal>(animalsRes);
      const adoptionData = normalizeResponse<Adoption>(adoptionsRes);

      // Set state
      setSignalements(signalementData);
      setAnimals(animalData);
      setAdoptions(adoptionData);
    } catch (err: any) {
      console.error("Error loading home data:", err);
      setError("Unable to load data. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-load on mount
  useEffect(() => {
    loadData();
  }, []);

  return {
    signalements,
    animals,
    adoptions,
    isLoading,
    error,
    refetch: loadData,
  };
}

/**
 * Derived data selectors (for cleaner component code)
 */
export function useHomeDataSelectors(data: UseHomeDataReturn) {
  // Recent signalements (first 3)
  const recentSignalements = data.signalements.slice(0, 3);

  // Count of adopted animals
  const adoptedCount = data.adoptions.filter(
    (a) => a.status === AdoptionStatusEnum.COMPLETED
  ).length;

  // Stats object
  const stats = {
    animals: data.animals.length,
    adoptions: adoptedCount,
    signalements: data.signalements.length,
  };

  return {
    recentSignalements,
    adoptedCount,
    stats,
  };
}
