import axios, { AxiosInstance, AxiosError } from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { jwtDecode } from "jwt-decode";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system";
import { decode as decodeBase64 } from "base64-arraybuffer";
import { compressImagesForUpdate } from "../utils/imageCompression";
import type {
  User,
  Animal,
  Signalement,
  Adoption,
  Facture,
  FactureWithContributions,
  Contribution,
  Association,
  Reclamation,
} from "../types";

// ============================================================
// Configuration & Constants
// ============================================================

// ✅ Configuration pour développement local avec support emulateur + appareil physique
// Frontend: http://localhost:8081 ou http://localhost:8082 (Expo)
// Backend: http://localhost:8000 (FastAPI)
// 
// Pour Android Emulator: 10.0.2.2:8000 (special emulator alias)
// Pour appareil physique sur LAN: IP réelle du PC (ex: 192.168.1.31:8000)
// Pour iOS Simulator: localhost:8000

// 🔧 Configuration pour Android (émulateur vs appareil physique)
// - Émulateur Android: utilise 10.0.2.2 (alias spécial pour accéder à localhost du PC)
// - Appareil physique: utilise l'IP réelle du PC (ex: 192.168.1.31)
const PHYSICAL_DEVICE_IP = "192.168.1.31";
const EMULATOR_IP = "10.0.2.2"; // Special alias for Android emulator to reach host machine

const EXPO_PUBLIC_API_URL = (
  (process.env.EXPO_PUBLIC_API_URL as string | undefined) ??
  ((Constants.expoConfig as any)?.extra?.apiUrl as string | undefined)
)
  ?.trim();

const normalizeApiUrl = (value?: string | null): string | null => {
  if (!value) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed.replace(/\/$/, "");
  }

  return `http://${trimmed.replace(/\/$/, "")}`;
};

const extractHost = (hostUri?: string | null): string | null => {
  if (!hostUri) return null;
  return hostUri.split(":")[0] || null;
};

const getExpoDevHost = (): string | null => {
  const expoConfigHost = extractHost((Constants.expoConfig as any)?.hostUri);
  if (expoConfigHost) return expoConfigHost;

  const manifest2Host = extractHost((Constants as any)?.manifest2?.extra?.expoClient?.hostUri);
  if (manifest2Host) return manifest2Host;

  const legacyManifestHost = extractHost((Constants as any)?.manifest?.debuggerHost);
  if (legacyManifestHost) return legacyManifestHost;

  return null;
};

const getApiHost = (): string => {
  const normalizedUrl = normalizeApiUrl(EXPO_PUBLIC_API_URL);

  if (normalizedUrl) {
    try {
      return new URL(normalizedUrl).hostname;
    } catch {
      // Ignore malformed override and continue with auto-detection.
    }
  }

  // No explicit API URL configured; fall back to Expo dev host for local emulator/simulator usage.
  if (__DEV__) {
    const expoHost = getExpoDevHost();
    if (expoHost && expoHost !== "localhost" && expoHost !== "127.0.0.1") {
      return expoHost;
    }
  }

  if (Platform.OS === "android") {
    // Fallback for Android emulator when Expo host cannot be detected.
    return EMULATOR_IP;
  }
  // iOS simulator / web fallback
  return "localhost";
};

const API_HOST = getApiHost();
const NORMALIZED_API_URL = normalizeApiUrl(EXPO_PUBLIC_API_URL);
export const API_BASE_URL = NORMALIZED_API_URL || `http://${API_HOST}:8000/api/v1`;
const BACKEND_URL = NORMALIZED_API_URL
  ? NORMALIZED_API_URL.replace(/\/api\/v1\/?$/, "")
  : `http://${API_HOST}:8000`;

// Log resolved URLs for debugging
if (__DEV__) {
  console.log('🔧 API Config:');
  console.log('  EXPO_PUBLIC_API_URL:', EXPO_PUBLIC_API_URL);
  console.log('  API_HOST:', API_HOST);
  console.log('  API_BASE_URL:', API_BASE_URL);
  console.log('  BACKEND_URL:', BACKEND_URL);
}

// Utility: Convert relative backend paths to full URLs
export const getBackendUrl = (path?: string | null): string => {
  if (!path) return "";
  // If already a full URL, return as is
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  // If relative path (e.g., /uploads/...), prepend backend URL
  if (path.startsWith("/")) {
    return `${BACKEND_URL}${path}`;
  }
  return path;
};

const TOKENS = {
  ACCESS: "access_token",
  REFRESH: "refresh_token",
};

const ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
    SIGNUP: "/auth/signup",
    LOGOUT: "/auth/logout",
    REFRESH: "/auth/refresh",
  },
  SIGNALEMENTS: "/signalements/",
  ADOPTIONS: "/adoptions/",
  ANIMALS: "/animals/",
  ASSOCIATIONS: "/associations/",
  FACTURES: "/factures/",
  RECLAMATIONS: "/reclamations/",
  USERS: "/users/",
};

// ============================================================
// Types
// ============================================================

interface DecodedToken {
  sub: string;
  role: string;
  permissions: string[];
  exp: number;
}

interface ApiError {
  message: string;
  status?: number;
}

export interface BecomeAssociationPayload {
  name: string;
  email: string;
  phone: string;
  address: string;
  region: string;
  website?: string;
  description: string;
}

// ============================================================
// Token Management with In-Memory Caching
// ============================================================

let cachedAccessToken: string | null = null;
let cachedRefreshToken: string | null = null;

export const tokenService = {
  async setTokens(accessToken: string, refreshToken?: string) {
    cachedAccessToken = accessToken;
    await AsyncStorage.setItem(TOKENS.ACCESS, accessToken);

    if (refreshToken) {
      cachedRefreshToken = refreshToken;
      await AsyncStorage.setItem(TOKENS.REFRESH, refreshToken);
    }
  },

  async getAccessToken(): Promise<string | null> {
    if (cachedAccessToken) return cachedAccessToken;
    cachedAccessToken = await AsyncStorage.getItem(TOKENS.ACCESS);
    return cachedAccessToken;
  },

  getAccessTokenSync(): string | null {
    return cachedAccessToken;
  },

  async getRefreshToken(): Promise<string | null> {
    if (cachedRefreshToken) return cachedRefreshToken;
    cachedRefreshToken = await AsyncStorage.getItem(TOKENS.REFRESH);
    return cachedRefreshToken;
  },

  async clearTokens() {
    cachedAccessToken = null;
    cachedRefreshToken = null;
    await AsyncStorage.removeItem(TOKENS.ACCESS);
    await AsyncStorage.removeItem(TOKENS.REFRESH);
    await AsyncStorage.removeItem("user");
  },

  decodeToken(token: string): DecodedToken | null {
    try {
      return jwtDecode<DecodedToken>(token);
    } catch (error) {
      return null;
    }
  },

  async isTokenValid(token: string): Promise<boolean> {
    try {
      const decoded = this.decodeToken(token);
      if (!decoded) return false;
      const now = Math.floor(Date.now() / 1000);
      return decoded.exp > now;
    } catch {
      return false;
    }
  },
};

// ============================================================
// Axios Instance & Interceptors
// ============================================================

interface PendingPromise {
  resolve: (token: string | null) => void;
  reject: (error: any) => void;
}

let isRefreshing = false;
let failedQueue: PendingPromise[] = [];

const processQueue = (
  error: any,
  token: string | null = null
) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 120000,  // 120s timeout for concurrent Neon database requests
});

// ⏱️ Create axios instance with extended timeout for image uploads (PUT/POST with images)
// ⚠️ NO default Content-Type header! FormData needs to set it automatically with boundary
const apiWithLongTimeout: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,  // 2 minutes for large image payloads
});

// Request interceptor - add JWT token to all requests
api.interceptors.request.use(
  async (config: any) => {
    // Use sync version for performance
    const token = tokenService.getAccessTokenSync();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  }
);

// Response interceptor - handle 401 with automatic token refresh
api.interceptors.response.use(
  (response: any) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest: any = error.config;

    // Only handle 401 errors and prevent infinite loops
    if (error.response?.status === 401 && !originalRequest._retry) {
      // If already refreshing, queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string | null) => {
              if (token) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                resolve(api(originalRequest));
              } else {
                reject(error);
              }
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await tokenService.getRefreshToken();
        if (!refreshToken) {
          throw new Error("No refresh token available");
        }

        const response = await api.post(ENDPOINTS.AUTH.REFRESH, {
          refresh_token: refreshToken,
        });

        const { access_token } = response.data;

        await tokenService.setTokens(access_token);

        processQueue(null, access_token);

        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return api(originalRequest);
      } catch (err) {
        processQueue(err, null);
        await tokenService.clearTokens();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ✅ Apply same interceptors to apiWithLongTimeout
apiWithLongTimeout.interceptors.request.use(
  async (config: any) => {
    const token = tokenService.getAccessTokenSync();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  }
);

apiWithLongTimeout.interceptors.response.use(
  (response: any) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest: any = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string | null) => {
              if (token) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                resolve(apiWithLongTimeout(originalRequest));
              } else {
                reject(error);
              }
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await tokenService.getRefreshToken();
        if (!refreshToken) {
          throw new Error("No refresh token available");
        }

        const response = await apiWithLongTimeout.post(ENDPOINTS.AUTH.REFRESH, {
          refresh_token: refreshToken,
        });

        const { access_token } = response.data;

        await tokenService.setTokens(access_token);

        processQueue(null, access_token);

        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return apiWithLongTimeout(originalRequest);
      } catch (err) {
        processQueue(err, null);
        await tokenService.clearTokens();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export const apiService = {
  get: <T,>(url: string) => api.get<T>(url).then((res) => res.data),
  post: <T,>(url: string, data?: any) =>
    api.post<T>(url, data).then((res) => res.data),
  put: <T,>(url: string, data?: any) =>
    api.put<T>(url, data).then((res) => res.data),
  delete: <T,>(url: string) => api.delete<T>(url).then((res) => res.data),
};

// ============================================================
// Authentication Service
// ============================================================

export const authService = {
  login: (email: string, password: string) =>
    api.post(ENDPOINTS.AUTH.LOGIN, { email, password }),

  signup: (email: string, password: string, name: string, region?: string) =>
    api.post(ENDPOINTS.AUTH.SIGNUP, { email, password, name, region }),

  logout: () => api.post(ENDPOINTS.AUTH.LOGOUT),

  refreshToken: (refreshToken: string) =>
    api.post(ENDPOINTS.AUTH.REFRESH, { refresh_token: refreshToken }),
};

// ============================================================
// Helper: Convert image URI (base64 or file) to Blob
// ============================================================

const blobFromFileUri = async (uri: string): Promise<Blob> => {
  if (uri.startsWith('data:')) {
    // Base64 data URI - parse manually (fetch() doesn't work on data: URIs in React Native)
    // Format: data:image/jpeg;base64,<base64-string>
    const matches = uri.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) {
      throw new Error(`Invalid data URI format: ${uri.substring(0, 50)}...`);
    }
    
    const mimeType = matches[1]; // e.g., "image/jpeg"
    const base64String = matches[2]; // e.g., "iVBORw0KGgo..."
    
    try {
      // Decode base64 to Uint8Array (React Native/Expo compatible - NOT ArrayBuffer!)
      const arrayBuffer = decodeBase64(base64String);
      const uint8Array = new Uint8Array(arrayBuffer); // ✅ Convert to Uint8Array
      const blob = new Blob([uint8Array], { type: mimeType });
      
      if (__DEV__) {
        console.log(`✅ Data URI parsed: ${blob.size} bytes (${mimeType})`);
      }
      return blob;
    } catch (err) {
      console.error(`❌ Failed to decode data URI:`, err);
      throw new Error(`Base64 decode failed: ${err}`);
    }
  } else if (uri.startsWith('file://') || uri.startsWith('/')) {
    // File URI - read from filesystem using expo-file-system (React Native safe)
    if (__DEV__) {
      console.log(`📂 Reading file: ${uri}`);
    }
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      // Convert base64 to Uint8Array buffer (React Native/Expo compatible - NOT ArrayBuffer!)
      const arrayBuffer = decodeBase64(base64);
      const uint8Array = new Uint8Array(arrayBuffer); // ✅ Convert to Uint8Array
      const blob = new Blob([uint8Array], { type: 'image/jpeg' });
      
      if (__DEV__) {
        console.log(`✅ File read: ${uri.substring(0, 50)}... (${blob.size} bytes)`);
      }
      return blob;
    } catch (err) {
      console.error(`❌ Failed to read file ${uri}:`, err);
      throw new Error(`File read failed: ${err}`);
    }
  }
  throw new Error(`Invalid image URI format. Expected data: or file:// URI. Got: ${uri.substring(0, 50)}...`);
};

// ============================================================
// Signalement Service
// ============================================================

export const signalementService = {
  getAll: (params?: { skip?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.skip !== undefined) query.append("skip", String(params.skip));
    if (params?.limit !== undefined) query.append("limit", String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiService.get<Signalement[] | { total: number; items: Signalement[] }>(`${ENDPOINTS.SIGNALEMENTS}${suffix}`);
  },

  getById: (id: string) =>
    apiService.get<Signalement>(`${ENDPOINTS.SIGNALEMENTS}${id}`), 

  /**
   * Upload images for a signalement
   * @param signalementId - ID of the signalement
   * @param imageUris - Array of base64 or file URIs
   * @returns Array of image URLs
   */
  uploadImages: async (signalementId: string, imageUris: string[]): Promise<string[]> => {
    if (!imageUris || imageUris.length === 0) {
      return [];
    }

    const uploadedUrls: string[] = [];
    const token = tokenService.getAccessTokenSync();
    
    // Log diagnostics
    if (__DEV__) {
      console.log(`📸 Starting upload: ${imageUris.length} image(s)`);
      console.log(`🔌 Backend: ${API_BASE_URL}`);
      console.log(`🔑 Token present: ${token ? '✅' : '❌'}`);
    }

    for (let i = 0; i < imageUris.length; i++) {
      const uri = imageUris[i];
      let fileUriToUpload = uri;
      let tempFileCreated = false;

      try {
        if (__DEV__) {
          const uriPreview = uri.startsWith('data:') 
            ? `data:${uri.substring(5, 30)}...` 
            : uri.substring(0, 50) + '...';
          console.log(`[${i + 1}/${imageUris.length}] URI: ${uriPreview}`);
        }
        
        // ✅ EXPO-COMPATIBLE: Convert data: URIs to temporary files
        // Expo FormData works better with actual file paths
        if (uri.startsWith('data:')) {
          try {
            // Extract base64 from data: URI
            const matches = uri.match(/^data:([^;]+);base64,(.+)$/);
            if (!matches) {
              throw new Error('Invalid data: URI format');
            }
            
            const base64String = matches[2];
            const tempFilePath = `${FileSystem.cacheDirectory}temp_image_${i}_${Date.now()}.jpg`;
            
            // Write base64 to temporary file
            await FileSystem.writeAsStringAsync(tempFilePath, base64String, {
              encoding: FileSystem.EncodingType.Base64,
            });
            
            fileUriToUpload = tempFilePath;
            tempFileCreated = true;
            
            if (__DEV__) {
              console.log(`[${i + 1}/${imageUris.length}] Temp file created: ${tempFilePath}`);
            }
          } catch (err) {
            console.error(`❌ Failed to create temp file from base64:`, err);
            throw new Error(`Failed to prepare image: ${err}`);
          }
        }
        
        // ✅ Create FormData with actual file path (Expo native way)
        const formData = new FormData();
        formData.append('file', {
          uri: fileUriToUpload,
          type: 'image/jpeg',
          name: `image_${i}.jpg`,
        } as any);

        if (__DEV__) {
          console.log(`[${i + 1}/${imageUris.length}] Uploading from: ${fileUriToUpload}`);
        }

        // ✅ Use fetch instead of Axios (100% reliable for FormData in React Native)
        // Axios has issues with file:// URIs and FormData boundaries
        const uploadUrl = `${API_BASE_URL}${ENDPOINTS.SIGNALEMENTS}${signalementId}/images`;
        const fetchResponse = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            Authorization: token ? `Bearer ${token}` : '',
            // ❌ Don't set Content-Type - let FormData handle the multipart boundary
          },
          body: formData,
        });

        if (!fetchResponse.ok) {
          const errorText = await fetchResponse.text();
          throw new Error(`Upload failed: ${fetchResponse.status} - ${errorText}`);
        }

        const responseData = await fetchResponse.json();
        uploadedUrls.push(responseData.image_url);
        if (__DEV__) {
          console.log(`✅ Image ${i + 1}/${imageUris.length}: ${responseData.image_url}`);
        }
        
        // ✅ Clean up temporary file
        if (tempFileCreated) {
          try {
            await FileSystem.deleteAsync(fileUriToUpload, { idempotent: true });
            if (__DEV__) {
              console.log(`🗑️ Temp file deleted`);
            }
          } catch (err) {
            console.warn(`⚠️ Failed to delete temp file:`, err);
          }
        }
      } catch (error: any) {
        // Provide detailed error diagnostics
        let errorMsg = "Unknown error";
        
        if (error.code === 'ECONNABORTED') {
          errorMsg = `Timeout after 120s - upload too slow`;
        } else if (error.code === 'ECONNREFUSED') {
          errorMsg = `Connection refused - backend not reachable at ${API_BASE_URL}`;
        } else if (error.response?.status === 401) {
          errorMsg = `Unauthorized - token invalid or expired`;
        } else if (error.response?.status === 403) {
          errorMsg = `Forbidden - insufficient permissions`;
        } else if (error.response?.status === 413) {
          errorMsg = `Payload too large - image too big`;
        } else if (error.response?.status >= 500) {
          errorMsg = `Server error (${error.response.status})`;
        } else if (error.message?.includes('Network request failed')) {
          errorMsg = `Network error - check internet connection and backend URL (${API_BASE_URL})`;
        } else {
          errorMsg = error.message || String(error);
        }
        
        console.error(`❌ Image ${i + 1}/${imageUris.length}: ${errorMsg}`);
        throw new Error(`Image upload failed: ${errorMsg}`);
      }
    }

    if (__DEV__) {
      console.log(`✅ All ${uploadedUrls.length}/${imageUris.length} images uploaded`);
    }
    return uploadedUrls;
  },

  // 🚀 Create method - accepts URLs only (images uploaded separately)
  create: async (data: Partial<Signalement>) => {
    if (__DEV__) {
      console.log("📤 Creating signalement with", data.images_urls?.length || 0, "image(s)");
    }
    
    // Validate: no base64 images allowed
    if (data.images_urls?.some(url => url.startsWith('data:'))) {
      throw new Error("Base64 images not allowed. Upload images first using POST /signalements/{id}/images");
    }

    return apiService.post<Signalement>(ENDPOINTS.SIGNALEMENTS, data)
      .then((res) => {
        if (__DEV__) {
          console.log("✅ Signalement created");
        }
        return res;
      })
      .catch((err) => {
        console.error("❌ Create error:", err.message);
        throw err;
      });
  },

  // 🚀 Update method - accepts URLs only (images uploaded separately)
  update: async (id: string, data: Partial<Signalement>) => {
    // Validate: no base64 images allowed
    if (data.images_urls?.some(url => url.startsWith('data:'))) {
      throw new Error("Base64 images not allowed. Upload images first using POST /signalements/{id}/images");
    }

    return apiService.put<Signalement>(`${ENDPOINTS.SIGNALEMENTS}${id}`, data)
      .then((res) => {
        if (__DEV__) {
          console.log("✅ Signalement updated");
        }
        return res;
      })
      .catch((err) => {
        console.error("❌ Update error:", err.message);
        throw err;
      });
  },

  assign: (id: string, volunteerId: string) =>
    apiService.post<Signalement>(
      `${ENDPOINTS.SIGNALEMENTS}${id}/assign`,
      { volunteer_id: volunteerId }
    ),

  // ✅ NEW: Workflow Actions for new status system
  takeCharge: (id: string) =>
    apiService.post<Signalement>(
      `${ENDPOINTS.SIGNALEMENTS}${id}/take-charge`,
      {}
    ),

  confirmPresence: (id: string) =>
    apiService.post<Signalement>(
      `${ENDPOINTS.SIGNALEMENTS}${id}/confirm-presence`,
      {}
    ),

  markResolved: (id: string) =>
    apiService.post<Signalement>(
      `${ENDPOINTS.SIGNALEMENTS}${id}/mark-resolved`,
      {}
    ),

  cancelAssignment: (id: string) =>
    apiService.post<Signalement>(
      `${ENDPOINTS.SIGNALEMENTS}${id}/cancel-assignment`,
      {}
    ),

  delete: (id: string) =>
    apiService.delete<void>(`${ENDPOINTS.SIGNALEMENTS}${id}`),
};

// ============================================================
// Adoption Service
// ============================================================

export const adoptionService = {
  getAll: (params?: { skip?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.skip !== undefined) query.append("skip", String(params.skip));
    if (params?.limit !== undefined) query.append("limit", String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiService.get<Adoption[]>(`${ENDPOINTS.ADOPTIONS}${suffix}`);
  },

  getById: (id: string) =>
    apiService.get<Adoption>(`${ENDPOINTS.ADOPTIONS}${id}`),

  getUserAdoptions: (userId: string) =>
    apiService.get<Adoption[]>(`${ENDPOINTS.ADOPTIONS}user/${userId}`),

  getUserAdoptedAnimals: (userId: string) =>
    apiService.get<any[]>(`${ENDPOINTS.ADOPTIONS}user/${userId}/animals`),

  requestAdoption: (animalId: string) =>
    apiService.post<Adoption>(ENDPOINTS.ADOPTIONS, { animal_id: animalId }),

  approveAdoption: (adoptionId: string) =>
    apiService.post<Adoption>(
      `${ENDPOINTS.ADOPTIONS}${adoptionId}/approve`,
      {}
    ),

  rejectAdoption: (adoptionId: string) =>
    apiService.post<Adoption>(
      `${ENDPOINTS.ADOPTIONS}${adoptionId}/reject`,
      {}
    ),
};

// ============================================================
// Animal Service
// ============================================================

export const animalService = {
  getAll: (params?: { skip?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.skip !== undefined) query.append("skip", String(params.skip));
    if (params?.limit !== undefined) query.append("limit", String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiService.get<Animal[]>(`${ENDPOINTS.ANIMALS}${suffix}`);
  },

  getById: (id: number) =>
    apiService.get<Animal>(`${ENDPOINTS.ANIMALS}${id}`),

  getAvailable: () =>
    apiService.get<Animal[]>(`${ENDPOINTS.ANIMALS}available`),

  getAdopted: () =>
    apiService.get<Animal[]>(`${ENDPOINTS.ANIMALS}adopted`),

  search: (filters: {
    name?: string;
    species?: string;
    city?: string;
    location?: string;
    breed?: string;
    size?: string;
    age?: string;
    behavior?: string;
    status?: string;
    vaccinated?: boolean;
    sterilized?: boolean;
    skip?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (filters.name) query.append("name", filters.name);
    if (filters.species) query.append("species", filters.species);
    if (filters.city) query.append("city", filters.city);
    if (filters.location) query.append("location", filters.location);
    if (filters.breed) query.append("breed", filters.breed);
    if (filters.size) query.append("size", filters.size);
    if (filters.age) query.append("age", filters.age);
    if (filters.behavior) query.append("behavior", filters.behavior);
    if (filters.status) query.append("status", filters.status);
    if (filters.vaccinated !== undefined) query.append("vaccinated", String(filters.vaccinated));
    if (filters.sterilized !== undefined) query.append("sterilized", String(filters.sterilized));
    if (filters.skip !== undefined) query.append("skip", String(filters.skip));
    if (filters.limit !== undefined) query.append("limit", String(filters.limit));

    return apiService.get<any>(`${ENDPOINTS.ANIMALS}search?${query.toString()}`);
  },

  create: (data: Partial<Animal>) =>
    apiService.post<Animal>(ENDPOINTS.ANIMALS, data),

  update: (id: string, data: Partial<Animal>) =>
    apiService.put<Animal>(`${ENDPOINTS.ANIMALS}${id}`, data),

  delete: (id: string) =>
    apiService.delete<void>(`${ENDPOINTS.ANIMALS}${id}`),

  markAsAdopted: (id: number) =>
    apiService.post<Animal>(`${ENDPOINTS.ANIMALS}${id}/adopt`, {}),
};

// ============================================================
// Facture Service
// ============================================================

export const factureService = {
  getAll: (params?: { skip?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.skip !== undefined) query.append("skip", String(params.skip));
    if (params?.limit !== undefined) query.append("limit", String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiService.get<Facture[] | { total: number; items: Facture[] }>(`${ENDPOINTS.FACTURES}${suffix}`);
  },

  getById: (id: number) =>
    apiService.get<Facture>(`${ENDPOINTS.FACTURES}${id}`),

  getWithContributions: (id: string) =>
    apiService.get<FactureWithContributions>(`/contributions/facture/${id}/detail`),

  getContributionSummary: (id: string) =>
    apiService.get<any>(`/contributions/facture/${id}/summary`),

  create: (data: Partial<Facture>) =>
    apiService.post<Facture>(ENDPOINTS.FACTURES, data),

  update: (id: number, data: Partial<Facture>) =>
    apiService.put<Facture>(`${ENDPOINTS.FACTURES}${id}`, data),

  markPaid: (id: number) =>
    apiService.post<Facture>(`${ENDPOINTS.FACTURES}${id}/mark-paid`, {}),

  delete: (id: number) =>
    apiService.delete<void>(`${ENDPOINTS.FACTURES}${id}`),

  // ✅ NEW: Payment management methods
  updateStatus: (id: string, status: "EN_ATTENTE" | "PAYEE") =>
    apiService.post<Facture>(`${ENDPOINTS.FACTURES}${id}/update-status`, { status }),

  updatePayment: (id: string, paidAmount: number) =>
    apiService.post<Facture>(`${ENDPOINTS.FACTURES}${id}/update-payment`, { paid_amount: paidAmount }),
};

// ============================================================
// Contribution Service
// ============================================================

export const contributionService = {
  create: (data: { facture_id: string; proposed_amount: number; description?: string }) =>
    apiService.post<Contribution>("/contributions/", data),

  getMe: () =>
    apiService.get<Contribution[]>("/contributions/me"),

  getByFacture: (factureId: string) =>
    apiService.get<Contribution[]>(`/contributions/facture/${factureId}`),

  getByContributor: (contributorId: string) =>
    apiService.get<Contribution[]>(`/contributions/contributor/${contributorId}`),

  respond: (id: string, data: { status: "Acceptée" | "Refusée"; response_message?: string }) =>
    apiService.post<Contribution>(`/contributions/${id}/respond`, data),

  delete: (id: string) =>
    apiService.delete<void>(`/contributions/${id}`),
};

// ============================================================
// Reclamation Service
// ============================================================

export const reclamationService = {
  getAll: (params?: { skip?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.skip !== undefined) query.append("skip", String(params.skip));
    if (params?.limit !== undefined) query.append("limit", String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiService.get<Reclamation[] | { total: number; items: Reclamation[] }>(`${ENDPOINTS.RECLAMATIONS}${suffix}`);
  },

  getById: (id: string) =>
    apiService.get<Reclamation>(`${ENDPOINTS.RECLAMATIONS}${id}`),

  create: (data: Partial<Reclamation>) =>
    apiService.post<Reclamation>(ENDPOINTS.RECLAMATIONS, data),

  update: (id: string, data: Partial<Reclamation>) =>
    apiService.put<Reclamation>(`${ENDPOINTS.RECLAMATIONS}${id}`, data),

  respond: (id: string, response: string) =>
    apiService.post<Reclamation>(
      `${ENDPOINTS.RECLAMATIONS}${id}/respond`,
      { response }
    ),

  resolve: (id: string) =>
    apiService.post<Reclamation>(
      `${ENDPOINTS.RECLAMATIONS}${id}/mark-resolved`,
      {}
    ),

  delete: (id: string) =>
    apiService.delete<void>(`${ENDPOINTS.RECLAMATIONS}${id}`),
};

// ============================================================
// User Service
// ============================================================

export const userService = {
  getProfile: () =>
    apiService.get<User>("/users/profile"),

  updateProfile: (data: Partial<User>) =>
    apiService.put<User>("/users/profile", data),

  becomeAssociation: (data: BecomeAssociationPayload) =>
    apiService.post<User>("/users/become-association", data),

  getUsers: () =>
    apiService.get<User[]>(ENDPOINTS.USERS),

  getUserById: (id: string | number) =>
    apiService.get<User>(`${ENDPOINTS.USERS}${id}`),

  updateUser: (id: string | number, data: Partial<User>) =>
    apiService.put<User>(`${ENDPOINTS.USERS}${id}`, data),

  deleteUser: (id: string | number) =>
    apiService.delete<void>(`${ENDPOINTS.USERS}${id}`),

  uploadAvatar: async (imageUri: string) => {
    try {
      const token = tokenService.getAccessTokenSync();
      const uploadUrl = `${API_BASE_URL}/users/avatar`;

      // RN/Expo reliable multipart upload: use file URI directly in FormData.
      const formData = new FormData();
      formData.append("file", {
        uri: imageUri,
        type: "image/jpeg",
        name: `avatar_${Date.now()}.jpg`,
      } as any);

      if (__DEV__) {
        console.log("📤 Avatar upload start", {
          uploadUrl,
          hasToken: !!token,
          imageUri: imageUri?.slice(0, 80),
        });
      }

      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          // Do not set Content-Type here; fetch adds multipart boundary automatically.
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Avatar upload failed: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      return data as User;
    } catch (error: any) {
      console.error("Upload avatar error:", error);
      if (error?.message?.includes("Network request failed")) {
        throw new Error(`Network error - backend unreachable at ${API_BASE_URL}`);
      }
      throw error;
    }
  },

  removeAvatar: () =>
    apiService.delete<void>("/users/avatar"),
};

// ============================================================
// Association Service
// ============================================================

export const associationService = {
  getById: (id: string | number) =>
    apiService.get<Association>(`${ENDPOINTS.ASSOCIATIONS}${id}`),
};

// ============================================================
// Permission Service (for UX only - NOT for security!)
// ============================================================
// ⚠️ IMPORTANT: This service is for UI/UX decisions ONLY
// Backend is the source of truth for authorization checks
// Do NOT use this for sensitive operations

export const permissionService = {
  hasPermission: (user: User | null, permission: string): boolean => {
    if (!user) return false;
    return user.permissions?.includes(permission) ?? false;
  },

  hasRole: (user: User | null, role: string): boolean => {
    if (!user) return false;
    return user.role === role;
  },

  canAccess: (user: User | null, requiredPermissions: string[]): boolean => {
    if (!user) return false;
    return requiredPermissions.every((perm) =>
      user.permissions?.includes(perm)
    );
  },

  canAccessAny: (user: User | null, permissions: string[]): boolean => {
    if (!user) return false;
    return permissions.some((perm) => user.permissions?.includes(perm));
  },
};

// ============================================================
// Notification Service
// ============================================================


export const notificationService = {
  getAll: (skip: number = 0, limit: number = 50) =>
    apiService.get<any>(`/notifications?skip=${skip}&limit=${limit}`),

  getUnread: () =>
    apiService.get<any>("/notifications/unread"),

  getUnreadCount: () =>
    apiService.get<{ unread_count: number }>("/notifications/unread/count"),

  getById: (id: string) =>
    apiService.get<any>(`/notifications/${id}`),

  markAsRead: (id: string) =>
    apiService.post<any>(`/notifications/${id}/mark-read`, {}),

  markAllAsRead: () =>
    apiService.post<{ marked_count: number }>("/notifications/mark-all-read", {}),

  delete: (id: string) =>
    apiService.delete<void>(`/notifications/${id}`),

  update: (id: string, data: { read?: boolean; [key: string]: any }) =>
    apiService.put<any>(`/notifications/${id}`, data),
};

// 📱 Device Service - Push notification token registration
export const deviceService = {
  /**
   * Register a device push token with the backend
   * Called when app first launches to enable push notifications
   */
  registerPushToken: (data: {
    push_token: string;
    device_name?: string;
    device_os?: string;
    app_version?: string;
  }) =>
    apiService.post<any>(`/devices/register`, data),

  /**
   * Get all registered devices for current user
   */
  getDevices: () =>
    apiService.get<any>(`/devices`),

  /**
   * Get specific device details
   */
  getDevice: (deviceId: string) =>
    apiService.get<any>(`/devices/${deviceId}`),

  /**
   * Update device information
   */
  updateDevice: (deviceId: string, data: { device_name?: string; is_active?: boolean }) =>
    apiService.put<any>(`/devices/${deviceId}`, data),

  /**
   * Delete/unregister a device
   */
  deleteDevice: (deviceId: string) =>
    apiService.delete<void>(`/devices/${deviceId}`),
};
