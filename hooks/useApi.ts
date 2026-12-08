import { useQuery, useMutation } from "@tanstack/react-query";
import { apiCall } from "../services/api";

// Hooks pour les signalements
export function useSignalements() {
  return useQuery({
    queryKey: ["signalements"],
    queryFn: async () => {
      const response = await apiCall<any[]>("/signalements");
      return response.data ?? [];
    },
  });
}

export function useSignalement(id: string) {
  return useQuery({
    queryKey: ["signalements", id],
    queryFn: async () => {
      const response = await apiCall<any>(`/signalements/${id}`);
      return response.data;
    },
  });
}

export function useCreateSignalement() {
  return useMutation({
    mutationFn: async (data: any) => {
      const response = await apiCall<any>("/signalements", {
        method: "POST",
        body: JSON.stringify(data),
      });
      return response.data;
    },
  });
}

// Hooks pour les adoptions
export function useAnimals() {
  return useQuery({
    queryKey: ["animals"],
    queryFn: async () => {
      const response = await apiCall<any[]>("/animals");
      return response.data ?? [];
    },
  });
}

export function useAnimal(id: string) {
  return useQuery({
    queryKey: ["animals", id],
    queryFn: async () => {
      const response = await apiCall<any>(`/animals/${id}`);
      return response.data;
    },
  });
}

// Hooks pour les utilisateurs
export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const response = await apiCall<any>("/user/profile");
      return response.data;
    },
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: async (data: any) => {
      const response = await apiCall<any>("/user/profile", {
        method: "PUT",
        body: JSON.stringify(data),
      });
      return response.data;
    },
  });
}
