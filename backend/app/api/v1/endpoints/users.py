"""User endpoints"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user
from ....repositories.user_repo import UserRepository
from ....services.permission_service import PermissionService
from ....schemas.user import UserResponse, UserProfileResponse, UserUpdateRequest
from ....schemas.association import BecomeAssociationRequest
from ....models.association import Association
from ....models.user import UserRole
import logging
import os
import shutil
from pathlib import Path

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/users", tags=["users"])


@router.post("/become-association", response_model=UserResponse)
async def become_association(
    association_data: BecomeAssociationRequest,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Convert current benevole account to association with validated association details."""

    user_repo = UserRepository(db)
    user = user_repo.get_by_id(current_user.id)

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    role_value = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role_value == "association":
        raise HTTPException(status_code=400, detail="Le compte est deja une association")

    if user.association_id:
        raise HTTPException(status_code=400, detail="Ce compte est deja lie a une association")

    existing_association = (
        db.query(Association)
        .filter(Association.email == association_data.email)
        .first()
    )
    if existing_association:
        raise HTTPException(status_code=400, detail="Cet email est deja utilise par une association")

    association = Association(
        name=association_data.name,
        email=association_data.email,
        phone=association_data.phone,
        address=association_data.address,
        city=association_data.region,
        website=association_data.website,
        description=association_data.description,
    )
    db.add(association)
    db.flush()

    # Keep user record aligned with submitted association information.
    user.role = UserRole.ASSOCIATION
    user.association_id = association.id
    user.phone = association_data.phone
    user.location = association_data.address
    user.region = association_data.region
    db.commit()
    db.refresh(user)

    permission_service = PermissionService(db)
    permissions = permission_service.get_user_permissions(user.id)

    logger.info("User %s became association %s", user.id, association.id)

    role_value = user.role.value if hasattr(user.role, 'value') else str(user.role)

    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        location=user.location,
        region=user.region,
        association_id=getattr(user, "association_id", None),
        role=role_value,
        avatar=user.avatar,
        is_active=user.is_active,
        is_verified=user.is_verified,
        last_login=user.last_login,
        permissions=permissions,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


@router.get("/profile", response_model=UserProfileResponse)
async def get_profile(
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get current user profile with permissions"""
    
    user_repo = UserRepository(db)
    user = user_repo.get_by_id(current_user.id)
    
    permission_service = PermissionService(db)
    permissions = permission_service.get_user_permissions(current_user.id)
    
    # ✅ CRITICAL FIX: Convert role to string value (handle Enum)
    role_value = user.role.value if hasattr(user.role, 'value') else str(user.role)
    
    # Role display labels
    role_labels = {
        "visitor": "Visiteur",
        "benevole": "Bénévole",
        "association": "Association",
        "admin": "Administrateur"
    }
    
    return UserProfileResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        location=user.location,
        region=user.region,  # ✅ NEW
        association_id=getattr(user, "association_id", None),  # ✅ CRITICAL FIX: Include association_id
        role=role_value,  # ✅ CRITICAL FIX: Use string value
        avatar=user.avatar,
        is_active=user.is_active,
        is_verified=user.is_verified,  # ✅ NEW
        permissions=permissions,
        created_at=user.created_at,
        updated_at=user.updated_at,
        last_login=user.last_login,  # ✅ NEW
        role_display=role_labels.get(role_value, role_value),  # ✅ CRITICAL FIX: Look up using string value
        permission_count=len(permissions)
    )


@router.put("/profile", response_model=UserResponse)
async def update_profile(
    profile_data: UserUpdateRequest,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update current user profile"""
    
    user_repo = UserRepository(db)
    update_dict = profile_data.dict(exclude_unset=True)
    user = user_repo.update(current_user.id, update_dict)
    
    permission_service = PermissionService(db)
    permissions = permission_service.get_user_permissions(current_user.id)
    
    logger.info(f"User {current_user.id} updated profile")
    
    # ✅ CRITICAL FIX: Convert role to string value (handle Enum)
    role_value = user.role.value if hasattr(user.role, 'value') else str(user.role)
    
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        location=user.location,
        region=user.region,  # ✅ NEW
        association_id=getattr(user, "association_id", None),  # ✅ CRITICAL FIX: Include association_id
        role=role_value,
        avatar=user.avatar,
        is_active=user.is_active,
        is_verified=user.is_verified,  # ✅ NEW
        last_login=user.last_login,  # ✅ NEW
        permissions=permissions,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


@router.post("/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Upload user avatar"""
    
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/jpg"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Only JPEG and PNG images are allowed")
    
    # Validate file size (max 5MB)
    max_size = 5 * 1024 * 1024
    file_size = 0
    
    try:
        # Create avatars directory if it doesn't exist
        # Path calculation: users.py -> app/ -> backend/
        backend_root = Path(__file__).parent.parent.parent.parent.parent
        avatar_dir = backend_root / "uploads" / "avatars"
        avatar_dir.mkdir(parents=True, exist_ok=True)
        
        # Generate filename with user ID
        file_ext = Path(file.filename).suffix
        filename = f"{current_user.id}{file_ext}"
        filepath = avatar_dir / filename
        
        # Save file in chunks
        with open(filepath, "wb") as f:
            while True:
                chunk = await file.read(1024 * 1024)  # Read 1MB chunks
                if not chunk:
                    break
                file_size += len(chunk)
                if file_size > max_size:
                    raise HTTPException(status_code=413, detail="File too large (max 5MB)")
                f.write(chunk)
        
        # Save avatar path to database
        user_repo = UserRepository(db)
        # Store the API endpoint URL for the avatar (with CORS support)
        avatar_url = f"/api/v1/users/avatar/{filename}"
        update_dict = {"avatar": avatar_url}
        user = user_repo.update(current_user.id, update_dict)
        
        permission_service = PermissionService(db)
        permissions = permission_service.get_user_permissions(current_user.id)
        
        logger.info(f"User {current_user.id} uploaded avatar: {filename}")
        
        # ✅ CRITICAL FIX: Convert role to string value (handle Enum)
        role_value = user.role.value if hasattr(user.role, 'value') else str(user.role)
        
        return UserResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            phone=user.phone,
            location=user.location,
            region=user.region,  # ✅ NEW
            association_id=getattr(user, "association_id", None),  # ✅ CRITICAL FIX: Include association_id
            role=role_value,
            avatar=user.avatar,
            is_active=user.is_active,
            is_verified=user.is_verified,  # ✅ NEW
            last_login=user.last_login,  # ✅ NEW
            permissions=permissions,
            created_at=user.created_at,
            updated_at=user.updated_at,
        )
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Avatar upload error: {e}")
        raise HTTPException(status_code=500, detail="Error uploading avatar")


@router.delete("/avatar")
async def remove_avatar(
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Remove user avatar"""
    
    try:
        user_repo = UserRepository(db)
        user = user_repo.get_by_id(current_user.id)
        
        # Delete physical file if exists
        if user.avatar:
            # Extract filename from avatar URL
            # /api/v1/users/avatar/uuid.jpg -> uuid.jpg
            # /uploads/avatars/uuid.jpg -> uuid.jpg (legacy)
            filename = user.avatar.split("/")[-1]
            backend_root = Path(__file__).parent.parent.parent.parent.parent
            filepath = backend_root / "uploads" / "avatars" / filename
            
            if filepath.exists():
                filepath.unlink()
                logger.info(f"Deleted avatar file: {filepath}")
        
        # Update database
        update_dict = {"avatar": None}
        user_repo.update(current_user.id, update_dict)
        
        logger.info(f"User {current_user.id} removed avatar")
        
        return {"message": "Avatar removed successfully"}
    
    except Exception as e:
        logger.error(f"Avatar removal error: {e}")
        raise HTTPException(status_code=500, detail="Error removing avatar")




@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: str,
    db: Session = Depends(get_db)
):
    """Get user by ID (public endpoint - returns public user info)"""
    user_repo = UserRepository(db)
    user = user_repo.get_by_id(user_id)
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # For public access, we return basic user info needed for contact
    permission_service = PermissionService(db)
    permissions = permission_service.get_user_permissions(user_id)
    
    # ✅ CRITICAL FIX: Convert role to string value (handle Enum)
    role_value = user.role.value if hasattr(user.role, 'value') else str(user.role)
    
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        location=user.location,
        region=user.region,  # ✅ NEW
        association_id=getattr(user, "association_id", None),  # ✅ CRITICAL FIX: Include association_id
        role=role_value,
        avatar=user.avatar,
        is_active=user.is_active,
        is_verified=user.is_verified,  # ✅ NEW
        last_login=user.last_login,  # ✅ NEW
        permissions=permissions,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


@router.get("/avatar/{filename}")
async def get_avatar(filename: str):
    """Serve user avatar with proper CORS headers"""
    
    try:
        # Validate filename to prevent directory traversal
        if ".." in filename or "/" in filename or "\\" in filename:
            raise HTTPException(status_code=400, detail="Invalid filename")
        
        # Build filepath
        backend_root = Path(__file__).parent.parent.parent.parent.parent
        avatar_dir = backend_root / "uploads" / "avatars"
        filepath = avatar_dir / filename
        
        # Check if file exists
        if not filepath.exists():
            logger.warning(f"Avatar file not found: {filename}")
            raise HTTPException(status_code=404, detail="Avatar not found")
        
        # Check if it's actually an image file
        if not filepath.is_file():
            raise HTTPException(status_code=400, detail="Invalid file path")
        
        # Determine media type
        suffix_lower = filepath.suffix.lower()
        media_type_map = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".gif": "image/gif",
            ".webp": "image/webp"
        }
        media_type = media_type_map.get(suffix_lower, "application/octet-stream")
        
        logger.info(f"Serving avatar: {filename}")
        
        # Return file with explicit CORS headers
        return FileResponse(
            path=filepath,
            media_type=media_type,
            headers={
                "Cache-Control": "public, max-age=3600",  # Cache for 1 hour
                "X-Content-Type-Options": "nosniff",
            }
        )
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error serving avatar {filename}: {e}")
        raise HTTPException(status_code=500, detail="Error serving avatar")
