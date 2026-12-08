/**
 * Role-based permission system
 * Defines which roles can access which screens
 */

export type UserRole = 'visitor' | 'benevole' | 'association' | 'admin';

export interface ScreenPermissions {
  visible: boolean; // Should the tab be visible
  accessible: boolean; // Can the user access this screen
  canEdit?: boolean;
  canDelete?: boolean;
  canCreate?: boolean;
}

// Define which roles can access each screen
const SCREEN_ACCESS: Record<string, Set<UserRole>> = {
  Dashboard: new Set(['admin']),
  Home: new Set(['visitor', 'benevole', 'association', 'admin']),
  Adoptions: new Set(['visitor', 'benevole', 'association', 'admin']),
  Signalements: new Set(['benevole', 'association', 'admin']),
  Reclamations: new Set(['benevole', 'association', 'admin']),
  Factures: new Set(['benevole', 'association', 'admin']),
  Profil: new Set(['visitor', 'benevole', 'association', 'admin']),
};

/**
 * Check if a user role can access a specific screen
 */
export function canAccessScreen(screenName: string, userRole: UserRole | undefined): boolean {
  if (!userRole) return false;
  const allowedRoles = SCREEN_ACCESS[screenName];
  return allowedRoles ? allowedRoles.has(userRole) : false;
}

/**
 * Check if a screen tab should be visible for a user role
 * For visitor (adopter), only show Home, Adoptions, and Profil
 */
export function isScreenTabVisible(screenName: string, userRole: UserRole | undefined): boolean {
  if (!userRole) return false;

  // For visitor, only show basic tabs
  if (userRole === 'visitor') {
    return ['Home', 'Adoptions', 'Profil'].includes(screenName);
  }

  // Dashboard only visible to admin
  if (screenName === 'Dashboard' && userRole !== 'admin') {
    return false;
  }

  // All other roles see all tabs (Signalements, Reclamations, Factures will show NotAuthorized if needed)
  return true;
}

/**
 * Get permissions for a specific screen and role
 */
export function getScreenPermissions(screenName: string, userRole: UserRole | undefined): ScreenPermissions {
  const accessible = canAccessScreen(screenName, userRole);
  const visible = isScreenTabVisible(screenName, userRole);

  return {
    accessible,
    visible,
    canEdit: accessible && (userRole === 'admin' || userRole === 'benevole' || userRole === 'association'),
    canDelete: accessible && (userRole === 'admin' || userRole === 'benevole' || userRole === 'association'),
    canCreate: accessible && (userRole === 'admin' || userRole === 'benevole' || userRole === 'association'),
  };
}

/**
 * Get detailed message for unauthorized access
 */
export function getUnauthorizedMessage(screenName: string, userRole: UserRole | undefined): string {
  const messages: Record<string, string> = {
    Dashboard: 'Le tableau de bord est réservé aux administrateurs.',
    Signalements: 'Les signalements sont accessibles aux bénévoles, associations et administrateurs.',
    Reclamations: 'Les réclamations sont accessibles aux bénévoles, associations et administrateurs.',
    Factures: 'Les factures sont accessibles aux bénévoles, associations et administrateurs.',
  };

  return messages[screenName] || `Vous n'avez pas accès à cette section (rôle: ${userRole}).`;
}
