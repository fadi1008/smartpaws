/**
 * Frontend RBAC Utilities
 * 
 * ⚠️ IMPORTANT: This mirrors the backend permissions logic
 * Keep synchronized with: backend/app/utils/permissions.py
 * 
 * Single source of truth: Backend validates permissions
 * Frontend: Just checks for UX (quick feedback)
 */

import { UserRole } from "../types";

/**
 * Frontend permissions-to-role mapping
 * Mirrors backend PERMISSIONS_MATRIX for consistent UX
 */
const ROLE_PERMISSIONS: Record<UserRole, Set<string>> = {
  visitor: new Set([
    "read_home",
    "read_faq",
    "read_veterinaires",
    "read_associations",
  ]),

  benevole: new Set([
    "read_home",
    "read_faq",
    "read_veterinaires",
    "read_associations",
    "read_animals",
    "read_signalements",
    "create_signalement",
    "read_adoptions",
    "create_adoption_request",
    "read_factures",
    "read_reclamations",
    "create_reclamation",
    "read_notifications",
    "update_notification",
  ]),

  association: new Set([
    // All benevole permissions
    "read_home",
    "read_faq",
    "read_veterinaires",
    "read_associations",
    "read_animals",
    "create_animal",
    "update_animal",
    "delete_animal",
    "read_signalements",
    "create_signalement",
    "update_signalement",
    "delete_signalement",
    "assign_signalement",
    "read_adoptions",
    "create_adoption_request",
    "update_adoption_status",
    "approve_adoption",
    "reject_adoption",
    "read_factures",
    "create_facture",
    "update_facture",
    "delete_facture",
    "read_reclamations",
    "create_reclamation",
    "update_reclamation",
    "respond_reclamation",
    "read_notifications",
    "update_notification",
    "manage_notifications",
  ]),

  admin: new Set([
    // All permissions - represented by a special "manage_all" flag
    "manage_all",
  ]),
};

/**
 * Check if a role has a specific permission
 * 
 * ⚠️ Important: This is for UX only!
 * Real authorization happens on the backend.
 * Use this to show/hide UI elements and provide early feedback.
 * 
 * @param role User's role
 * @param permission Permission to check
 * @returns true if role has permission
 */
export function hasPermission(role: UserRole | null | undefined, permission: string): boolean {
  if (!role) return false;

  const permissions = ROLE_PERMISSIONS[role];
  if (!permissions) return false;

  // Admin has all permissions
  if (permissions.has("manage_all")) return true;

  return permissions.has(permission);
}

/**
 * Check if user can perform an action on a specific resource
 * Combines RBAC + ownership checks
 * 
 * @param role User's role
 * @param permission Permission to check
 * @param isOwner Whether user is the resource owner
 * @returns true if user can perform action
 */
export function canModifyResource(
  role: UserRole | null | undefined,
  permission: string,
  isOwner: boolean
): boolean {
  // Admin can always modify
  if (role === "admin") return true;

  // Owner can modify their own resources (if they have base permission)
  if (isOwner && hasPermission(role, permission)) return true;

  // Association/other roles with explicit permission
  return hasPermission(role, permission);
}

/**
 * Get all human-readable permissions for a role
 * Useful for displaying role capabilities
 * 
 * @param role User's role
 * @returns Array of permission strings
 */
export function getPermissionsForRole(role: UserRole): string[] {
  const permissions = ROLE_PERMISSIONS[role];
  return permissions ? Array.from(permissions) : [];
}

/**
 * Check if role is administrative
 * 
 * @param role User's role
 * @returns true if role is admin or association
 */
export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "association";
}

/**
 * Get display name for a permission
 * For UI labels
 * 
 * @param permission Permission identifier
 * @returns Human-readable permission name
 */
export function getPermissionLabel(permission: string): string {
  const labels: Record<string, string> = {
    read_home: "Accueil",
    read_faq: "FAQ",
    read_veterinaires: "Vétérinaires",
    read_associations: "Associations",
    read_animals: "Consulter animaux",
    create_animal: "Créer animal",
    update_animal: "Modifier animal",
    delete_animal: "Supprimer animal",
    read_signalements: "Consulter signalements",
    create_signalement: "Créer signalement",
    update_signalement: "Modifier signalement",
    delete_signalement: "Supprimer signalement",
    assign_signalement: "Assigner signalement",
    read_adoptions: "Consulter adoptions",
    create_adoption_request: "Demander adoption",
    update_adoption_status: "Modifier statut adoption",
    approve_adoption: "Approuver adoption",
    reject_adoption: "Rejeter adoption",
    read_factures: "Consulter factures",
    create_facture: "Créer facture",
    update_facture: "Modifier facture",
    delete_facture: "Supprimer facture",
    read_reclamations: "Consulter réclamations",
    create_reclamation: "Créer réclamation",
    update_reclamation: "Modifier réclamation",
    respond_reclamation: "Répondre réclamation",
    read_notifications: "Consulter notifications",
    update_notification: "Mettre à jour notification",
    manage_notifications: "Gérer notifications",
    manage_all: "Accès complet",
  };

  return labels[permission] || permission;
}
