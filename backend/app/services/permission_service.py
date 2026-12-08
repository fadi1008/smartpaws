"""
Permission service - manages user permissions and access control
"""

from sqlalchemy.orm import Session
from ..utils.permissions import (
    UserRole,
    Permission,
    get_role_permissions,
    has_permission,
    get_role_permissions_list,
)
from app.repositories.user_repo import UserRepository
from app.core.exceptions import UserNotFoundError
import logging

logger = logging.getLogger(__name__)


class PermissionService:
    """Service for managing user permissions"""
    
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)
    
    def get_user_permissions(self, user_id: str) -> list:
        """
        Get all permissions for a user by their role
        
        Args:
            user_id: The user's ID
            
        Returns:
            List of permission strings
            
        Raises:
            UserNotFoundError: If user doesn't exist
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise UserNotFoundError(user_id)
        
        # Récupérer les permissions selon le rôle (role is now a string)
        role_value = user.role if user.role else "benevole"
        permissions = get_role_permissions_list(role_value)
        
        logger.debug(f"User {user_id} ({role_value}) has {len(permissions)} permissions")
        return permissions
    
    def can_user_perform(
        self,
        user_id: str,
        permission: Permission
    ) -> bool:
        """
        Check if a user can perform a specific action
        
        Args:
            user_id: The user's ID
            permission: The permission to check
            
        Returns:
            True if user has permission, False otherwise
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            logger.warning(f"Permission check for non-existent user: {user_id}")
            return False
        
        can_perform = has_permission(user.role, permission)
        
        if not can_perform:
            # Role is now stored as a string
            role_value = user.role if user.role else "benevole"
            logger.warning(
                f"User {user_id} ({role_value}) denied permission: {permission.value}"
            )
        
        return can_perform
    
    def can_user_perform_by_role(
        self,
        role: str,
        permission: Permission
    ) -> bool:
        """
        Check if a role can perform a specific action
        
        Utilisé quand on a le rôle du token mais pas l'user en DB
        
        Args:
            role: The user's role (as string)
            permission: The permission to check
            
        Returns:
            True if role has permission, False otherwise
        """
        try:
            role_enum = UserRole(role)
            return has_permission(role_enum, permission)
        except ValueError:
            logger.warning(f"Invalid role: {role}")
            return False
    
    def get_user_role_info(self, user_id: str) -> dict:
        """
        Get complete role and permission info for a user
        
        Used in auth responses
        
        Args:
            user_id: The user's ID
            
        Returns:
            Dict with role and permissions
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise UserNotFoundError(user_id)
        
        role_labels = {
            "visitor": "Visiteur",
            "benevole": "Bénévole",
            "association": "Association",
            "admin": "Administrateur"
        }
        
        # user.role is already a string, no need to call .value
        user_role_str = user.role if isinstance(user.role, str) else user.role.value
        
        # Convert to UserRole enum for get_role_permissions_list
        from app.models.user import UserRole
        try:
            role_enum = UserRole(user_role_str)
        except ValueError:
            # Fallback if role is invalid
            role_enum = UserRole.BENEVOLE
        
        return {
            "role": user_role_str,
            "permissions": get_role_permissions_list(role_enum),
            "display_role": role_labels.get(user_role_str, user_role_str)
        }
