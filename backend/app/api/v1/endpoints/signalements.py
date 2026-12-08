"""Signalements Endpoints - API routes for signalements"""

from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File, Response
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user, get_current_user_optional, require_permission, require_role, check_ownership
from ....schemas.signalement import SignalementCreateRequest, SignalementResponse, SignalementUpdateRequest, SignalementListResponse, SignalementLiteListResponse, SignalementListItemResponse
from ....services.signalement_service import SignalementService
from ....repositories.signalement_repo import SignalementRepository
from ....utils.permissions import Permission, UserRole
from ....models.user import User
from ....config.settings import settings
import os
import shutil
from pathlib import Path
from uuid import uuid4
import logging
import time

# Performance logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/signalements", tags=["signalements"])


@router.post("/", response_model=SignalementResponse, status_code=status.HTTP_201_CREATED)
async def create_signalement(
    signalement_request: SignalementCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create new signalement (animal distress report)
    
    🔔 On creation, automatically notifies:
    - All regional intervenants (benevole/association) in the same region
    - They can see and take charge of the signalement immediately
    
    Regional Notification Logic:
    - Query: Find all active users where region = signalement.region AND role IN ('benevole', 'association')
    - Send: DB notification + push notification to each intervenant
    - Prevent: Duplicates (checks existing notifications), excludes reporter
    - Performance: Uses indexed queries (~5ms per regional lookup)
    """
    service = SignalementService(db)
    signalement_response = service.create_signalement(signalement_request, current_user)
    
    return signalement_response


@router.post("/{signalement_id}/images", response_model=dict)
async def upload_signalement_image(
    signalement_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Upload image for signalement via multipart/form-data
    
    **Content-Type: multipart/form-data** (NOT base64)
    
    - Accepts JPEG, PNG, WebP, GIF (max 5MB each)
    - Stores on disk with unique name
    - Returns image URL to be added to images_urls in subsequent PUT request
    
    Proper Usage (2-step process):
    1. POST /signalements/{id}/images with image file → get URL
    2. PUT /signalements/{id} with images_urls: ['url1', 'url2', ...]
    
    Returns:
    ```json
    {
      "success": true,
      "image_url": "http://localhost:8000/uploads/signalements/img.jpg"
    }
    ```
    """
    upload_start = time.time()
    
    # Validate file size (max 5MB)
    MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB
    file_size = len(await file.read())
    await file.seek(0)  # Reset file pointer
    
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large. Max size: 5MB. Got: {file_size / 1024 / 1024:.1f}MB"
        )
    
    repo = SignalementRepository(db)
    signalement = repo.get_by_id(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    # Check ownership/permission
    user_role = current_user.role if isinstance(current_user.role, str) else getattr(current_user.role, 'value', str(current_user.role))
    can_upload = check_ownership(current_user, signalement.created_by) or user_role in ["association", "admin"]
    
    if not can_upload:
        logger.warning(f"❌ Unauthorized image upload attempt by {current_user.id} for signalement {signalement_id}")
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot upload images for this signalement")
    
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type. Allowed: {', '.join(allowed_types)}"
        )
    
    # Create uploads directory
    upload_dir = Path("uploads") / "signalements"
    upload_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate unique filename
    file_ext = Path(file.filename).suffix
    unique_filename = f"{signalement_id}_{uuid4().hex}{file_ext}"
    file_path = upload_dir / unique_filename
    
    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        upload_duration = time.time() - upload_start
        logger.info(f"✅ Image uploaded: {unique_filename} ({file_size / 1024:.1f}KB, {upload_duration:.2f}s)")
        
    except Exception as e:
        logger.error(f"❌ File upload failed: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"File upload failed: {str(e)}"
        )
    
    # Return image URL (relative path - frontend will construct full URL dynamically)
    image_url = f"/uploads/signalements/{unique_filename}"
    
    return {
        "success": True,
        "image_url": image_url,  # ✅ Return RELATIVE path only - frontend constructs full URL
        "file_size": file_size,
        "message": "✅ Image uploaded successfully. Add this URL to images_urls in PUT request."
    }


@router.get("/", response_model=SignalementLiteListResponse)
async def list_signalements(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),  # Default 50, max 500
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    response: Response = None
):
    """List all signalements (lightweight - without images for performance)
    
    Returns:
    - total: Total count of signalements
    - items: List of signalements WITHOUT images_urls (use images_count instead)
    
    Use include_images=true query param to get full details with images.
    Use GET /{id} to fetch a specific signalement with its images.
    """
    service = SignalementService(db)
    total, signalements = service.list_signalements(skip, limit)
    
    # Add cache headers - cache for 60 seconds
    response.headers["Cache-Control"] = "public, max-age=60"
    
    # Convert to lightweight response models
    items = [SignalementListItemResponse.from_orm(s) for s in signalements]
    return SignalementLiteListResponse(
        total=total,
        items=items
    )


@router.get("/pending", response_model=SignalementLiteListResponse)
async def get_pending_signalements(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Get pending signalements (lightweight - without images)
    
    Returns pending signalements WITHOUT images_urls for performance.
    Use GET /{id} to fetch full details with images.
    """
    service = SignalementService(db)
    total, signalements = service.get_pending_signalements(skip, limit)
    
    # Convert to lightweight response models
    items = [SignalementListItemResponse.from_orm(s) for s in signalements]
    return SignalementLiteListResponse(
        total=total,
        items=items
    )


@router.get("/user/{user_id}", response_model=SignalementLiteListResponse)
async def get_user_signalements(
    user_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get signalements for specific user (lightweight - without images)
    
    Returns user's signalements WITHOUT images_urls for performance.
    Use GET /{id} to fetch full details with images.
    """
    service = SignalementService(db)
    total, signalements = service.get_user_signalements(user_id, skip, limit)
    
    # Convert to lightweight response models
    items = [SignalementListItemResponse.from_orm(s) for s in signalements]
    return SignalementLiteListResponse(
        total=total,
        items=items
    )


@router.get("/{signalement_id}", response_model=SignalementResponse)
async def get_signalement(
    signalement_id: str,
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Get signalement details (public - visitors allowed)"""
    service = SignalementService(db)
    signalement = service.get_signalement(signalement_id)
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    return signalement


@router.put("/{signalement_id}", response_model=SignalementResponse)
async def update_signalement(
    signalement_id: str,
    update_request: SignalementUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update signalement (requires permission + ownership)"""
    service = SignalementService(db)
    signalement = service.get_signalement(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    # ✅ RBAC + OWNERSHIP: User can update if:
    # 1. User is the creator, OR
    # 2. User is ASSOCIATION or ADMIN (managing others' signalements)
    user_role = current_user.role if isinstance(current_user.role, str) else current_user.role.value
    can_update = (check_ownership(current_user, signalement.created_by) or 
                  user_role in ["association", "admin"])
    
    if not can_update:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, 
                          detail="Cannot update this signalement")
    
    updated = service.update_signalement(signalement_id, update_request)
    return updated


@router.post("/{signalement_id}/assign", response_model=SignalementResponse)
async def assign_signalement(
    signalement_id: str,
    volunteer_id: str,
    current_user: User = Depends(require_permission(Permission.ASSIGN_SIGNALEMENT)),
    db: Session = Depends(get_db)
):
    """Assign signalement to volunteer (requires ASSIGN_SIGNALEMENT permission)"""
    service = SignalementService(db)
    signalement = service.assign_signalement(signalement_id, volunteer_id)
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    return signalement


@router.post("/{signalement_id}/mark-treated", response_model=SignalementResponse)
async def mark_as_treated(
    signalement_id: str,
    current_user: User = Depends(require_permission(Permission.UPDATE_SIGNALEMENT)),
    db: Session = Depends(get_db)
):
    """Mark signalement as treated (requires UPDATE_SIGNALEMENT permission)"""
    service = SignalementService(db)
    signalement = service.mark_as_treated(signalement_id)
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    return signalement


# ✅ NEW: Workflow Status Management Endpoints
# Implements: EN_ATTENTE → ASSIGNE → EN_COURS → RESOLU

@router.post("/{signalement_id}/take-charge", response_model=SignalementResponse)
async def take_charge(
    signalement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    📍 Intervenant (benevole/association) takes charge of a signalement
    EN_ATTENTE → ASSIGNE
    Sets 15min timeout - must confirm presence within 15 minutes
    """
    from ....services.signalement_status_service import SignalementStatusService
    from ....repositories.signalement_repo import SignalementRepository
    
    # Get the actual model, not the response schema
    repo = SignalementRepository(db)
    signalement = repo.get_by_id(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    status_svc = SignalementStatusService(db)
    return status_svc.take_charge(signalement, current_user)


@router.post("/{signalement_id}/confirm-presence", response_model=SignalementResponse)
async def confirm_presence(
    signalement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ✅ Intervenant confirms their presence on the scene
    ASSIGNE → EN_COURS
    """
    from ....services.signalement_status_service import SignalementStatusService
    from ....repositories.signalement_repo import SignalementRepository
    
    # Get the actual model, not the response schema
    repo = SignalementRepository(db)
    signalement = repo.get_by_id(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    status_svc = SignalementStatusService(db)
    return status_svc.confirm_presence(signalement, current_user)


@router.post("/{signalement_id}/mark-resolved", response_model=SignalementResponse)
async def mark_resolved(
    signalement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ✅ Mark signalement as resolved/complete
    EN_COURS → RESOLU
    """
    from ....services.signalement_status_service import SignalementStatusService
    from ....repositories.signalement_repo import SignalementRepository
    
    # Get the actual model, not the response schema
    repo = SignalementRepository(db)
    signalement = repo.get_by_id(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    status_svc = SignalementStatusService(db)
    return status_svc.mark_resolved(signalement, current_user)


@router.post("/{signalement_id}/cancel-assignment", response_model=SignalementResponse)
async def cancel_assignment(
    signalement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ❌ Intervenant cancels their assignment (if not yet confirmed)
    ASSIGNE → EN_ATTENTE
    Returns assignment to EN_ATTENTE so another intervenant can take it
    """
    from ....services.signalement_status_service import SignalementStatusService
    from ....repositories.signalement_repo import SignalementRepository
    
    # Get the actual model, not the response schema
    repo = SignalementRepository(db)
    signalement = repo.get_by_id(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    status_svc = SignalementStatusService(db)
    return status_svc.cancel_assignment(signalement, current_user)


@router.delete("/{signalement_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_signalement(
    signalement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete signalement (requires permission + ownership)"""
    repo = SignalementRepository(db)
    signalement = repo.get_by_id(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    # ✅ OWNERSHIP: User can delete if:
    # 1. User is the creator (reporter_id), OR
    # 2. User is ASSOCIATION or ADMIN
    user_id = str(current_user.id)
    creator_id = str(signalement.reporter_id)
    user_role = current_user.role if isinstance(current_user.role, str) else (current_user.role.value if hasattr(current_user.role, 'value') else str(current_user.role))
    
    is_creator = user_id == creator_id
    is_authorized_role = user_role in ["association", "admin"]
    
    if not (is_creator or is_authorized_role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Cannot delete this signalement"
        )
    
    success = repo.delete(signalement_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")


@router.delete("/{signalement_id}/images/{image_index}", response_model=SignalementResponse)
async def delete_signalement_image(
    signalement_id: str,
    image_index: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete specific image from signalement (requires ownership)"""
    repo = SignalementRepository(db)
    signalement = repo.get_by_id(signalement_id)
    
    if not signalement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signalement not found")
    
    # Check ownership
    user_id = str(current_user.id)
    creator_id = str(signalement.reporter_id)
    user_role = current_user.role if isinstance(current_user.role, str) else (current_user.role.value if hasattr(current_user.role, 'value') else str(current_user.role))
    
    is_creator = user_id == creator_id
    is_authorized_role = user_role in ["association", "admin"]
    
    if not (is_creator or is_authorized_role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Cannot modify this signalement"
        )
    
    # Delete image by index
    images = signalement.images_urls or []
    if image_index < 0 or image_index >= len(images):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image index")
    
    images.pop(image_index)
    update_data = {"images_urls": images}
    updated = repo.update(signalement_id, update_data)
    
    return SignalementResponse.from_orm(updated)
