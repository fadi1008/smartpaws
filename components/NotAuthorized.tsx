import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Lock } from "lucide-react-native";
import { useAuth } from "../services/AuthContext";

interface NotAuthorizedProps {
  title?: string;
  message?: string;
  showLogout?: boolean;
  onLogout?: () => void;
}

/**
 * Display not authorized view with optional logout button
 */
export function NotAuthorized({
  title = "Accès refusé",
  message = "Vous n'avez pas les permissions pour accéder à ce contenu",
  showLogout = true,
  onLogout,
}: NotAuthorizedProps) {
  const { logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      onLogout?.();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <View className="flex-1 items-center justify-center bg-red-50 px-4">
      <Lock size={48} color="#dc2626" />

      <Text className="mt-4 text-xl font-bold text-red-700">{title}</Text>

      <Text className="mt-2 text-center text-gray-600">{message}</Text>

      {showLogout && (
        <TouchableOpacity
          onPress={handleLogout}
          className="mt-6 rounded-lg bg-red-600 px-6 py-3"
        >
          <Text className="text-center font-semibold text-white">
            Se déconnecter
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
