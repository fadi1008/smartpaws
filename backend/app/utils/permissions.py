"""
Permission matrix and RBAC constants.
Defines what each role can do in the system.
"""

from enum import Enum
from typing import Dict, List, Set

# ==================== RÔLES ====================
class UserRole(str, Enum):
    """User roles in the system"""
    VISITOR = "visitor"
    BENEVOLE = "benevole"
    ASSOCIATION = "association"
    ADMIN = "admin"


# ==================== PERMISSIONS ====================
class Permission(str, Enum):
    """All available permissions in the system"""
    
    # Lectures publiques
    READ_HOME = "read_home"
    READ_FAQ = "read_faq"
    READ_VETERINAIRES = "read_veterinaires"
    READ_ASSOCIATIONS = "read_associations"
    
    # Animaux
    READ_ANIMALS = "read_animals"
    CREATE_ANIMAL = "create_animal"
    UPDATE_ANIMAL = "update_animal"
    DELETE_ANIMAL = "delete_animal"
    
    # Signalements
    READ_SIGNALEMENTS = "read_signalements"
    CREATE_SIGNALEMENT = "create_signalement"
    UPDATE_SIGNALEMENT = "update_signalement"
    DELETE_SIGNALEMENT = "delete_signalement"
    ASSIGN_SIGNALEMENT = "assign_signalement"
    
    # Adoptions
    READ_ADOPTIONS = "read_adoptions"
    CREATE_ADOPTION_REQUEST = "create_adoption_request"
    UPDATE_ADOPTION_STATUS = "update_adoption_status"
    APPROVE_ADOPTION = "approve_adoption"
    REJECT_ADOPTION = "reject_adoption"
    DELETE_ADOPTION = "delete_adoption"
    
    # Factures
    READ_FACTURES = "read_factures"
    CREATE_FACTURE = "create_facture"
    UPDATE_FACTURE = "update_facture"
    DELETE_FACTURE = "delete_facture"
    
    # Contributions (prise en charge de factures)
    READ_CONTRIBUTIONS = "read_contributions"
    CREATE_CONTRIBUTION = "create_contribution"
    RESPOND_CONTRIBUTION = "respond_contribution"  # For organization owners
    DELETE_CONTRIBUTION = "delete_contribution"
    
    # Réclamations
    READ_RECLAMATIONS = "read_reclamations"
    CREATE_RECLAMATION = "create_reclamation"
    UPDATE_RECLAMATION = "update_reclamation"
    RESPOND_RECLAMATION = "respond_reclamation"
    DELETE_RECLAMATION = "delete_reclamation"
    
    # Notifications
    READ_NOTIFICATIONS = "read_notifications"
    UPDATE_NOTIFICATION = "update_notification"
    MANAGE_NOTIFICATIONS = "manage_notifications"
    
    # Admin
    MANAGE_USERS = "manage_users"
    VIEW_DASHBOARD = "view_dashboard"
    VIEW_STATS = "view_stats"
    MANAGE_ALL = "manage_all"


# ==================== BASE PERMISSIONS ====================
# Permissions communes à tous les utilisateurs authentifiés
BASE_PERMISSIONS = {
    Permission.READ_HOME,
    Permission.READ_FAQ,
    Permission.READ_VETERINAIRES,
    Permission.READ_ASSOCIATIONS,
}

# Permissions publiques (visiteur + bénévole + association + admin)
PUBLIC_PERMISSIONS = BASE_PERMISSIONS | {
    Permission.READ_ANIMALS,
}


# ==================== PERMISSION MATRIX ====================
PERMISSIONS_MATRIX: Dict[UserRole, Set[Permission]] = {
    
    # Visiteur (non-authentifié) - Lecture seule
    UserRole.VISITOR: BASE_PERMISSIONS,
    
    # Bénévole (standard user)
    # ⚠️ Permissions limitées : créer seulement, pas de gestion globale
    # L'ownership (qui peut modifier/supprimer) est vérifiée au niveau métier
    UserRole.BENEVOLE: PUBLIC_PERMISSIONS | {
        # Animaux : créer des animaux pour adoption
        Permission.CREATE_ANIMAL,
        Permission.UPDATE_ANIMAL,
        Permission.DELETE_ANIMAL,
        # Signalements : créer et consulter ses propres signalements
        Permission.READ_SIGNALEMENTS,
        Permission.CREATE_SIGNALEMENT,
        # Adoptions : créer une demande d'adoption uniquement
        Permission.READ_ADOPTIONS,
        Permission.CREATE_ADOPTION_REQUEST,
        # Factures : consultation uniquement
        Permission.READ_FACTURES,
        # Contributions : créer et consulter uniquement
        Permission.READ_CONTRIBUTIONS,
        Permission.CREATE_CONTRIBUTION,
        # Réclamations : créer et consulter uniquement
        Permission.READ_RECLAMATIONS,
        Permission.CREATE_RECLAMATION,
        # Notifications
        Permission.READ_NOTIFICATIONS,
        Permission.UPDATE_NOTIFICATION,
    },
    
    # Association / Refuge - Gestion complète des ressources
    # Hérite implicitement des permissions bénévole via la logique métier
    UserRole.ASSOCIATION: PUBLIC_PERMISSIONS | {
        # Animaux : gestion complète (créer, modifier, supprimer via ownership)
        Permission.READ_ANIMALS,
        Permission.CREATE_ANIMAL,
        Permission.UPDATE_ANIMAL,
        Permission.DELETE_ANIMAL,
        # Signalements : gestion complète (assignation, modification)
        Permission.READ_SIGNALEMENTS,
        Permission.CREATE_SIGNALEMENT,
        Permission.UPDATE_SIGNALEMENT,
        Permission.DELETE_SIGNALEMENT,
        Permission.ASSIGN_SIGNALEMENT,
        # Adoptions : approuver/rejeter les demandes
        Permission.READ_ADOPTIONS,
        Permission.CREATE_ADOPTION_REQUEST,
        Permission.UPDATE_ADOPTION_STATUS,
        Permission.APPROVE_ADOPTION,
        Permission.REJECT_ADOPTION,
        Permission.DELETE_ADOPTION,
        # Factures : gestion complète
        Permission.READ_FACTURES,
        Permission.CREATE_FACTURE,
        Permission.UPDATE_FACTURE,
        Permission.DELETE_FACTURE,
        # Contributions : gestion complète (créer et répondre aux demandes)
        Permission.READ_CONTRIBUTIONS,
        Permission.CREATE_CONTRIBUTION,
        Permission.RESPOND_CONTRIBUTION,
        Permission.DELETE_CONTRIBUTION,
        # Réclamations : gestion complète
        Permission.READ_RECLAMATIONS,
        Permission.CREATE_RECLAMATION,
        Permission.UPDATE_RECLAMATION,
        Permission.RESPOND_RECLAMATION,
        Permission.DELETE_RECLAMATION,
        # Notifications : gestion complète
        Permission.READ_NOTIFICATIONS,
        Permission.UPDATE_NOTIFICATION,
        Permission.MANAGE_NOTIFICATIONS,
    },
    
    # Admin (full access)
    # Utilise MANAGE_ALL pour avoir accès à toutes les permissions
    UserRole.ADMIN: {
        Permission.MANAGE_ALL,
    }
}


# ==================== HELPER FUNCTIONS ====================
def get_role_permissions(role: UserRole) -> Set[Permission]:
    """
    Get all permissions for a specific role.
    
    ⚠️ IMPORTANT: RBAC + Logique métier (ownership)
    - RBAC vérifie si la permission existe pour le rôle
    - La logique métier (ownership) vérifie qui peut modifier/supprimer quelle ressource
    
    Exemple:
        has_permission(user, UPDATE_SIGNALEMENT) → vérifie le RBAC
        can_update_signalement(user, signalement) → vérifie aussi signalement.created_by == user.id
    """
    # Handle None role by defaulting to VISITOR (not authenticated)
    if role is None:
        role = UserRole.VISITOR
    
    # Normalize enums coming from other modules (e.g. SQLAlchemy model enum)
    if not isinstance(role, UserRole) and hasattr(role, "value"):
        role = role.value

    # If role is a string, convert to enum
    if isinstance(role, str):
        try:
            role = UserRole(role)
        except ValueError:
            role = UserRole.VISITOR
    
    permissions = PERMISSIONS_MATRIX.get(role, set())
    
    # Si admin, retourner toutes les permissions
    if Permission.MANAGE_ALL in permissions:
        return set(Permission)  # All permissions
    
    return permissions


def has_permission(role: UserRole, permission: Permission) -> bool:
    """Check if a role has a specific permission"""
    permissions = get_role_permissions(role)
    return permission in permissions or Permission.MANAGE_ALL in permissions


def get_role_permissions_list(role: UserRole) -> List[str]:
    """Get permissions as list of strings (for API response)"""
    return sorted([p.value for p in get_role_permissions(role)])


# ==================== ROLE CONSTANTS ====================
# Rôles administratifs
ADMIN_ROLES: Set[UserRole] = {UserRole.ADMIN}

# Rôles qui peuvent gérer les animaux
ANIMAL_MANAGEMENT_ROLES: Set[UserRole] = {
    UserRole.ASSOCIATION,
    UserRole.ADMIN
}

# Rôles qui peuvent accéder au dashboard
DASHBOARD_ROLES: Set[UserRole] = {UserRole.ADMIN}

# Rôles qui peuvent voir les stats complètes
STATS_ROLES: Set[UserRole] = {UserRole.ADMIN}


# ==================== OWNERSHIP VALIDATION ====================
"""
🔐 LOGIQUE D'OWNERSHIP (sécurité critique)

⚠️ IMPORTANT: RBAC seul ne suffit pas!
Le système RBAC contrôle l'accès global, mais c'est la logique d'OWNERSHIP
qui sécurise réellement les données.

Exemple : UPDATE_SIGNALEMENT
- RBAC: BENEVOLE a-t-il la permission? ❌ NON (trop de pouvoir)
- OWNERSHIP: Si BENEVOLE avait la permission, peut-il modifier?
            - ✅ OUI si signalement.created_by == user.id
            - ❌ NON sinon

👉 Implémenter au niveau des SERVICES, pas ici:

Services/signalement_service.py:
    def can_update_signalement(user, signalement):
        return (
            has_permission(user.role, Permission.UPDATE_SIGNALEMENT)
            and signalement.created_by == user.id
        ) or User.role == UserRole.ADMIN

Services/adoption_service.py:
    def can_update_adoption(user, adoption):
        return (
            has_permission(user.role, Permission.UPDATE_ADOPTION_STATUS)
            and adoption.created_by == user.id
        ) or user.association_id == adoption.association_id

    def can_approve_adoption(user, adoption):
        # Seulement ASSOCIATION ou ADMIN
        return (
            has_permission(user.role, Permission.APPROVE_ADOPTION)
            and user.association_id == adoption.association_id
        ) or user.role == UserRole.ADMIN

📋 Règles d'OWNERSHIP par entity:

SIGNALEMENT:
  - Créateur peut modifier/supprimer sien
  - ASSOCIATION peut modifier/supprimer/assigner
  - ADMIN peut tout faire

ADOPTION:
  - Créateur (demandeur) peut voir
  - ASSOCIATION associée peut approuver/rejeter
  - ADMIN peut tout faire

RECLAMATION:
  - Créateur peut voir/modifier sienne
  - ASSOCIATION peut répondre
  - ADMIN peut tout faire

FACTURE:
  - ASSOCIATION propriétaire peut gérer
  - ADMIN peut tout faire

ANIMAL:
  - ASSOCIATION propriétaire peut gérer
  - ADMIN peut tout faire
"""
