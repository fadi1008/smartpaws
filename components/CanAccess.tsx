import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useAuth } from "../hooks/useAuth";

interface CanAccessProps {
  permission?: string | string[];
  role?: string | string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  action?: "any" | "all"; // "any" = at least one permission, "all" = all permissions required
}

/**
 * Render children only if user has specified permission(s) or role(s)
 * Optionally show fallback content if access denied
 */
export function CanAccess({
  permission,
  role,
  children,
  fallback,
  action = "any",
}: CanAccessProps) {
  const { hasPermission, hasRole } = useAuth();

  const checkPermissions = (): boolean => {
    if (!permission) return true;
    
    const permissions = Array.isArray(permission) ? permission : [permission];

    if (action === "all") {
      // User must have ALL permissions
      return permissions.every((p) => hasPermission(p));
    } else {
      // User must have AT LEAST ONE permission
      return permissions.some((p) => hasPermission(p));
    }
  };

  const checkRoles = (): boolean => {
    if (!role) return true;
    
    const roles = Array.isArray(role) ? role : [role];
    return hasRole(roles as any);
  };

  const hasAccess = checkPermissions() && checkRoles();

  if (!hasAccess) {
    return fallback || null;
  }

  return <>{children}</>;
}

/**
 * Button wrapper that disables based on permissions/roles
 */
export interface ProtectedButtonProps {
  permission?: string | string[];
  role?: string | string[];
  onPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  style?: any;
  disabledStyle?: any;
}

export const ProtectedButton: React.FC<ProtectedButtonProps> = ({
  permission,
  role,
  onPress,
  disabled = false,
  children,
  style,
  disabledStyle,
}) => {
  const { hasPermission, hasRole } = useAuth();

  const hasPerms = (): boolean => {
    if (!permission) return true;
    const perms = Array.isArray(permission) ? permission : [permission];
    return perms.some((p) => hasPermission(p));
  };

  const hasCorrectRole = (): boolean => {
    if (!role) return true;
    const roles = Array.isArray(role) ? role : [role];
    return hasRole(roles as any);
  };

  const isDisabled = disabled || !hasPerms() || !hasCorrectRole();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      style={[
        {
          opacity: isDisabled ? 0.5 : 1,
        },
        style,
        isDisabled && disabledStyle,
      ]}
      activeOpacity={isDisabled ? 1 : 0.7}
    >
      {children}
    </TouchableOpacity>
  );
};

/**
 * Hook for checking multiple permissions and roles at once
 */
export const usePermissions = () => {
  const { user, hasPermission, hasRole } = useAuth();

  return {
    // Animal permissions
    canCreateAnimal: () => hasPermission("CREATE_ANIMAL"),
    canEditAnimal: () => hasPermission("UPDATE_ANIMAL"),
    canDeleteAnimal: () => hasPermission("DELETE_ANIMAL"),
    canReadAnimals: () => hasPermission("READ_ANIMALS"),

    // Facture permissions
    canCreateFacture: () => hasPermission("CREATE_FACTURE"),
    canEditFacture: () => hasPermission("UPDATE_FACTURE"),
    canDeleteFacture: () => hasPermission("DELETE_FACTURE"),
    canReadFactures: () => hasPermission("READ_FACTURES"),

    // Signalement permissions
    canCreateSignalement: () => hasPermission("CREATE_SIGNALEMENT"),
    canEditSignalement: () => hasPermission("UPDATE_SIGNALEMENT"),
    canDeleteSignalement: () => hasPermission("DELETE_SIGNALEMENT"),
    canAssignSignalement: () => hasPermission("ASSIGN_SIGNALEMENT"),
    canReadSignalements: () => hasPermission("READ_SIGNALEMENTS"),

    // Adoption permissions
    canCreateAdoption: () => hasPermission("CREATE_ADOPTION_REQUEST"),
    canApproveAdoption: () => hasPermission("APPROVE_ADOPTION"),
    canRejectAdoption: () => hasPermission("REJECT_ADOPTION"),
    canReadAdoptions: () => hasPermission("READ_ADOPTIONS"),

    // Reclamation permissions
    canCreateReclamation: () => hasPermission("CREATE_RECLAMATION"),
    canEditReclamation: () => hasPermission("UPDATE_RECLAMATION"),
    canDeleteReclamation: () => hasPermission("DELETE_RECLAMATION"),
    canReadReclamations: () => hasPermission("READ_RECLAMATIONS"),

    // Admin permissions
    canManageUsers: () => hasPermission("MANAGE_USERS"),
    canAccessAdminPanel: () => hasRole("admin"),

    // Role checks
    isAssociation: () => hasRole(["association", "admin"]),
    isBenevole: () => hasRole(["benevole", "association", "admin"]),
    isAdmin: () => hasRole("admin"),
    isVisitor: () => user?.role === "visitor",

    // Current user info
    currentRole: user?.role,
    currentUser: user,
  };
};
