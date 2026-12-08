import React from "react";
import { View, Text } from "react-native";
import { useAuth } from "../services/AuthContext";
import { UserRole } from "../types";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole | UserRole[];
  requiredPermission?: string | string[];
  fallback?: React.ReactNode;
}

/**
 * Wrapper component that restricts access based on user role or permission
 * Shows fallback if user doesn't have required access
 */
export function ProtectedRoute({
  children,
  requiredRole,
  requiredPermission,
  fallback,
}: ProtectedRouteProps) {
  const { isAuthenticated, hasRole, hasPermission } = useAuth();

  if (!isAuthenticated) {
    return fallback || <NotAuthorizedView />;
  }

  // Check role if required
  if (requiredRole) {
    if (!hasRole(requiredRole)) {
      return fallback || <NotAuthorizedView />;
    }
  }

  // Check permission if required
  if (requiredPermission) {
    if (!hasPermission(requiredPermission)) {
      return fallback || <NotAuthorizedView />;
    }
  }

  return <>{children}</>;
}

function NotAuthorizedView() {
  return (
    <View className="flex-1 items-center justify-center bg-red-50">
      <Text className="text-lg font-semibold text-red-700">Accès refusé</Text>
      <Text className="mt-2 text-center text-gray-600">
        Vous n'avez pas les permissions pour accéder à cette page
      </Text>
    </View>
  );
}
