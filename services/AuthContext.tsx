import React, { createContext, useState, useContext, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { jwtDecode } from "jwt-decode";
import { User, UserRole } from "../types";
import { authService, tokenService, userService } from "./api";

export interface AuthContextType {
  user: User | null;
  accessToken: string | null;  // ✅ NEW: Add access token for device registration
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  signup: (email: string, password: string, name: string, region?: string) => Promise<void>;
  setUser: (user: User | null) => void;
  hasPermission: (permission: string | string[]) => boolean;
  hasRole: (role: UserRole | UserRole[]) => boolean;
  canAccess: (permission: string | string[]) => boolean;
}

interface DecodedToken {
  sub: string;
  role: UserRole;
  permissions: string[];
  user_id: string;
  exp: number;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [accessToken, setAccessToken] = useState<string | null>(null);  // ✅ NEW: Store access token

  // Try to restore token on app start
  useEffect(() => {
    const restoreToken = async () => {
      try {
        console.log("🔄 AuthContext: Attempting to restore token...");
        
        const token = await tokenService.getAccessToken();
        const userData = await AsyncStorage.getItem("user");

        console.log("✅ AuthContext: Token exists:", !!token);
        console.log("✅ AuthContext: User data exists:", !!userData);

        if (token && userData) {
          const isValid = await tokenService.isTokenValid(token);
          console.log("✅ AuthContext: Token is valid:", isValid);

          if (isValid) {
            try {
              const user = JSON.parse(userData);
              const decodedToken = await tokenService.decodeToken(token);
              
              // Set permissions from decoded token if available, or from user data
              const permsToSet = decodedToken?.permissions || user.permissions || [];
              setPermissions(permsToSet);
              setAccessToken(token);  // ✅ NEW: Store the token
              
              // ✅ CRITICAL FIX: Refresh user data from backend to get updated association_id
              try {
                const freshUserData = await userService.getProfile();
                setUser(freshUserData);
                // Update cached user with fresh data including association_id
                await AsyncStorage.setItem("user", JSON.stringify(freshUserData));
                console.log("✅ AuthContext: User profile refreshed from backend:", freshUserData.email);
              } catch (refreshError) {
                console.warn("⚠️ AuthContext: Failed to refresh user from backend, using cached data:", refreshError);
                // If refresh fails, use cached data
                setUser(user);
              }
              
              console.log("✅ AuthContext: User restored successfully:", user.email);
            } catch (parseError) {
              console.error("❌ AuthContext: Failed to parse user data:", parseError);
              await tokenService.clearTokens();
              await AsyncStorage.removeItem("user");
            }
          } else {
            // Token expired, clear storage
            console.log("⏰ AuthContext: Token expired, clearing storage");
            await tokenService.clearTokens();
            await AsyncStorage.removeItem("user");
          }
        } else {
          console.log("📭 AuthContext: No token or user data found");
        }
      } catch (error) {
        console.error("❌ AuthContext: Restore token failed:", error);
      } finally {
        setIsLoading(false);
        console.log("✅ AuthContext: Loading complete");
      }
    };

    restoreToken();
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response: any = await authService.login(email, password);
      const { access_token, refresh_token, user: userData } = response.data;

      // Store tokens
      await tokenService.setTokens(access_token, refresh_token);

      // Decode token to get permissions
      const decodedToken = await tokenService.decodeToken(access_token);
      if (decodedToken) {
        setPermissions(decodedToken.permissions || []);
      }

      // Store user data
      const user: User = {
        id: userData.id,
        name: userData.name,
        email: userData.email,
        role: userData.role as UserRole,
        avatar: userData.avatar || "",
        phone: userData.phone || "",
        location: userData.location || "",
        association_id: userData.association_id,  // ✅ CRITICAL FIX: Include association_id from backend
        is_active: userData.is_active ?? true,
        is_verified: userData.is_verified ?? false,  // ✅ NEW: Add is_verified field
        permissions: userData.permissions || [],
        created_at: userData.created_at || new Date().toISOString(),
        updated_at: userData.updated_at || new Date().toISOString(),
      };

      await AsyncStorage.setItem("user", JSON.stringify(user));
      
      // ✅ CRITICAL FIX: Small delay to ensure AsyncStorage + token are ready
      // before hooks query for it. Prevents race condition causing 403 errors.
      await new Promise(resolve => setTimeout(resolve, 50));
      
      setAccessToken(access_token);  // ✅ Store access token for device registration
      setUser(user);
    } catch (error: any) {
      console.error("Login failed:", error);
      // Extract error message from backend response
      const errorMsg = 
        error?.response?.data?.detail ||
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error.message ||
        "Erreur de connexion";
      throw errorMsg;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (
    email: string,
    password: string,
    name: string,
    region?: string
  ) => {
    setIsLoading(true);
    try {
      const response: any = await authService.signup(email, password, name, region);
      const { access_token, refresh_token, user: userData } = response.data;

      // Store tokens
      await tokenService.setTokens(access_token, refresh_token);

      // Decode token to get permissions
      const decodedToken = await tokenService.decodeToken(access_token);
      if (decodedToken) {
        setPermissions(decodedToken.permissions || []);
      }

      // Store user data
      const user: User = {
        id: userData.id,
        name: userData.name,
        email: userData.email,
        role: userData.role as UserRole,
        avatar: userData.avatar || "",
        phone: userData.phone || "",
        location: userData.location || "",
        region: userData.region || "",
        association_id: userData.association_id,  // ✅ CRITICAL FIX: Include association_id from backend
        is_active: userData.is_active ?? true,
        is_verified: userData.is_verified ?? false,  // ✅ NEW: Add is_verified field
        permissions: userData.permissions || [],
        created_at: userData.created_at || new Date().toISOString(),
        updated_at: userData.updated_at || new Date().toISOString(),
      };

      await AsyncStorage.setItem("user", JSON.stringify(user));
      
      // ✅ CRITICAL FIX: Small delay to ensure AsyncStorage + token are ready
      // before hooks query for it. Prevents race condition causing 403 errors.
      await new Promise(resolve => setTimeout(resolve, 50));
      
      setAccessToken(access_token);  // ✅ NEW: Store the access token
      setUser(user);
    } catch (error: any) {
      console.error("Signup failed:", error);
      // Extract error message from backend response
      const errorMsg = 
        error?.response?.data?.detail ||
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error.message ||
        "Erreur lors de l'inscription";
      throw errorMsg;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      try {
        await authService.logout();
      } catch (error) {
        // Continue logout even if API call fails
      }

      // Clear storage
      await tokenService.clearTokens();
      await AsyncStorage.removeItem("user");

      setAccessToken(null);  // ✅ NEW: Clear the access token
      setUser(null);
      setPermissions([]);
    } catch (error) {
      console.error("Logout failed:", error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const hasPermission = (permission: string | string[]): boolean => {
    if (!user) return false;

    const perms = Array.isArray(permission) ? permission : [permission];
    return perms.some((p) => permissions.includes(p));
  };

  const hasRole = (role: UserRole | UserRole[]): boolean => {
    if (!user) return false;

    const roles = Array.isArray(role) ? role : [role];
    return roles.includes(user.role);
  };

  const canAccess = (permission: string | string[]): boolean => {
    return hasPermission(permission);
  };

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,  // ✅ NEW: Provide access token
        isLoading,
        isAuthenticated,
        login,
        logout,
        signup,
        setUser,
        hasPermission,
        hasRole,
        canAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
