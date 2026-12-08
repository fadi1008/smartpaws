from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer
from sqlalchemy.orm import Session
from app.config.database import SessionLocal
from app.core.security import decode_token
from app.repositories.user_repo import UserRepository
from app.utils.permissions import Permission, has_permission, UserRole
import logging
from typing import Optional

logger = logging.getLogger(__name__)

from typing import Generator

security = HTTPBearer()
# ✅ Optional security - doesn't throw 401 if no token
security_optional = HTTPBearer(auto_error=False)

def get_db() -> Generator:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

async def get_current_user(
    credentials = Depends(security),
    db: Session = Depends(get_db)
):
    """Get authenticated user from JWT token"""
    token = credentials.credentials
    payload = decode_token(token)
    
    user_id = payload.get("sub")
    role = payload.get("role")
    
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")
    
    # DB role is the source of truth. Token role can be stale after role updates.
    user_role = user.role if isinstance(user.role, str) else (user.role.value if hasattr(user.role, 'value') else str(user.role))
    if role and user_role != role:
        logger.info(f"Token role mismatch for user {user_id}: token={role}, db={user_role}")
    
    return user


async def get_current_user_optional(
    credentials = Depends(security_optional),
    db: Session = Depends(get_db)
):
    """
    Get current user from JWT token or return a VISITOR user if no token.
    
    ✅ Allows unauthenticated visitors to access public data (READ_* permissions).
    Used for public endpoints like GET /animals, GET /signalements, etc.
    """
    # If no credentials, return a visitor user
    if not credentials:
        logger.info("Request without authentication token - returning VISITOR user")
        # Create a pseudo-VISITOR user
        from app.models.user import User as UserModel
        return UserModel(
            id=None,
            email="visitor@smartpaws.local",
            name="Visiteur",
            role=UserRole.VISITOR.value,
            is_active=True
        )
    
    try:
        # Validate token
        token = credentials.credentials
        payload = decode_token(token)
        
        user_id = payload.get("sub")
        role = payload.get("role")
        
        if not user_id:
            logger.warning("Invalid token - no user_id in payload")
            return None
        
        repo = UserRepository(db)
        user = repo.get_by_id(user_id)
        
        if not user or not user.is_active:
            logger.warning(f"User not found or inactive: {user_id}")
            return None
        
        # DB role is source of truth; token role may be stale after updates.
        user_role = user.role if isinstance(user.role, str) else (user.role.value if hasattr(user.role, 'value') else str(user.role))
        if role and user_role != role:
            logger.info(f"Optional auth token role mismatch for user {user_id}: token={role}, db={user_role}")
        
        return user
    except Exception as e:
        logger.error(f"Error validating optional token: {e}")
        return None


async def get_current_active_user(
    current_user = Depends(get_current_user)
):
    """Verify user is active"""
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

# ==================== PERMISSION DECORATORS ====================

def require_permission(permission: Permission):
    """
    RBAC Decorator - Require a specific permission
    
    Validates that the authenticated user's role has the specified permission.
    Returns 403 Forbidden if permission is denied.
    
    **Usage:**
    ```python
    @router.post("/animals")
    async def create_animal(
        data: AnimalCreateRequest,
        current_user = Depends(require_permission(Permission.CREATE_ANIMAL))
    ):
        # Only users with CREATE_ANIMAL permission can access
        pass
    ```
    
    **Allowed Roles per Permission:**
    - Permission.CREATE_ANIMAL: ASSOCIATION, ADMIN
    - Permission.APPROVE_ADOPTION: ASSOCIATION, ADMIN
    - Permission.MANAGE_USERS: ADMIN only
    - etc.
    
    **Error Response:**
    ```json
    {
        "detail": "Permission denied: create_animal"
    }
    ```
    
    **Args:**
        permission (Permission): The permission to check
    
    **Returns:**
        Current user if permission granted
    
    **Raises:**
        HTTPException (403): If user lacks permission
        HTTPException (401): If not authenticated
    """
    async def check_permission(
        current_user = Depends(get_current_active_user)
    ):
        if not has_permission(current_user.role, permission):
            logger.warning(
                f"User {current_user.id} denied permission {permission.value}"
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission denied: {permission.value}"
            )
        return current_user
    return check_permission

def require_role(*roles: str):
    """
    RBAC Decorator - Require specific role(s)
    
    Validates that the authenticated user has one of the specified roles.
    Returns 403 Forbidden if role is not in the allowed list.
    
    Useful for very restrictive endpoints that only one role should access.
    For permission-based access, use @require_permission instead.
    
    **Usage:**
    ```python
    @router.get("/admin/dashboard")
    async def admin_dashboard(
        current_user = Depends(require_role("admin"))
    ):
        # Only admins can access
        pass
    
    # Multiple roles allowed:
    @router.post("/animals")
    async def manage_animals(
        current_user = Depends(require_role("admin", "association"))
    ):
        # Only admins and associations
        pass
    ```
    
    **Error Response:**
    ```json
    {
        "detail": "Access denied. Required roles: admin, association"
    }
    ```
    
    **Args:**
        *roles: Variable length argument list of role strings
               Examples: "admin", "association", "benevole"
    
    **Returns:**
        Current user if role matches
    
    **Raises:**
        HTTPException (403): If user's role not in allowed list
        HTTPException (401): If not authenticated
    """
    async def check_role(
        current_user = Depends(get_current_active_user)
    ):
        # Handle both string and Enum role types
        user_role = current_user.role if isinstance(current_user.role, str) else (current_user.role.value if hasattr(current_user.role, 'value') else str(current_user.role))
        
        if user_role not in roles:
            logger.warning(
                f"User {current_user.id} ({user_role}) denied role access. Required: {roles}"
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {', '.join(roles)}"
            )
        return current_user
    return check_role

def require_any_permission(*permissions: Permission):
    """
    RBAC Decorator - Require ANY of the specified permissions
    
    Validates that the authenticated user's role has at least ONE of the permissions.
    Returns 403 Forbidden if user lacks ALL permissions.
    
    Useful for endpoints that can be accessed by multiple roles with different permissions.
    
    **Usage:**
    ```python
    @router.post("/adoptions/{id}/respond")
    async def respond_to_adoption(
        adoption_id: str,
        response: AdoptionResponse,
        current_user = Depends(require_any_permission(
            Permission.APPROVE_ADOPTION,
            Permission.REJECT_ADOPTION
        ))
    ):
        # Users can access if they have EITHER permission
        pass
    ```
    
    **Error Response:**
    ```json
    {
        "detail": "Permission denied"
    }
    ```
    
    **Args:**
        *permissions: Variable length argument list of Permission enums
    
    **Returns:**
        Current user if at least one permission is granted
    
    **Raises:**
        HTTPException (403): If user lacks ALL permissions
        HTTPException (401): If not authenticated
    
    **Note:**
        For requiring ALL permissions, create separate @require_permission decorators
    """
    async def check_any_permission(
        current_user = Depends(get_current_active_user)
    ):
        has_any = any(
            has_permission(current_user.role, perm)
            for perm in permissions
        )
        if not has_any:
            user_role_str = current_user.role if isinstance(current_user.role, str) else current_user.role.value
            logger.warning(
                f"User {current_user.id} ({user_role_str}) denied all permissions. Required any of: {[p.value for p in permissions]}"
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Permission denied"
            )
        return current_user
    return check_any_permission


# ==================== OWNERSHIP VALIDATORS ====================

def check_ownership(user, resource_creator_id: str, allowed_override_role: str = "admin") -> bool:
    """
    Check if user is the owner of a resource or has admin role
    
    Used for operations like UPDATE, DELETE where only the creator or admin should access.
    
    **Args:**
        user: Current authenticated user
        resource_creator_id: The ID of the user who created the resource
        allowed_override_role: Role that bypasses ownership check (default: "admin")
    
    **Returns:**
        True if user owns the resource or is admin
        False otherwise
    
    **Example:**
    ```python
    @router.delete("/signalements/{id}")
    async def delete_signalement(
        signalement_id: str,
        current_user = Depends(get_current_user),
        db = Depends(get_db)
    ):
        signalement = service.get_signalement(signalement_id)
        
        # Check ownership or admin role
        if not check_ownership(current_user, signalement.created_by):
            raise HTTPException(status_code=403, detail="Cannot delete another user's resource")
        
        return service.delete_signalement(signalement_id)
    ```
    """
    user_id = str(user.id)
    creator_id = str(resource_creator_id)
    user_role = user.role if isinstance(user.role, str) else (user.role.value if hasattr(user.role, 'value') else str(user.role))
    
    return user_id == creator_id or user_role == allowed_override_role


def check_association_ownership(user, resource_org_id: str) -> bool:
    """
    Check if user belongs to the association that owns a resource
    
    Used for association-level operations where the association admin should access
    resources created by their association.
    
    **Args:**
        user: Current authenticated user
        resource_org_id: The organization/association ID that owns the resource
    
    **Returns:**
        True if user's association matches the resource's association, or user is admin
        False otherwise
    
    **Example:**
    ```python
    @router.delete("/animals/{id}")
    async def delete_animal(
        animal_id: str,
        current_user = Depends(get_current_user),
        db = Depends(get_db)
    ):
        animal = service.get_animal(animal_id)
        
        # Check association ownership
        if not check_association_ownership(current_user, animal.association_id):
            raise HTTPException(status_code=403, detail="You cannot manage this animal")
        
        return service.delete_animal(animal_id)
    ```
    """
    # Admin can always access
    user_role = user.role if isinstance(user.role, str) else (user.role.value if hasattr(user.role, 'value') else str(user.role))
    if user_role == "admin":
        return True
    
    # Check if user's association matches resource's association
    user_org_id = getattr(user, 'organization_id', None) or getattr(user, 'association_id', None)
    return user_org_id and str(user_org_id) == str(resource_org_id)
