"""Reclamations Endpoints - API routes for reclamations"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user, require_permission, require_role, check_ownership
from ....schemas.reclamation import ReclamationCreateRequest, ReclamationResponse, ReclamationUpdateRequest, ReclamationListResponse, ReclamationRespondRequest
from ....services.reclamation_service import ReclamationService
from ....utils.permissions import Permission, UserRole
from ....models.user import User

router = APIRouter(prefix="/reclamations", tags=["reclamations"])


@router.post("/", response_model=ReclamationResponse, status_code=status.HTTP_201_CREATED)
async def create_reclamation(
    reclamation_request: ReclamationCreateRequest,
    current_user: User = Depends(require_permission(Permission.CREATE_RECLAMATION)),
    db: Session = Depends(get_db)
):
    """Create new reclamation (requires CREATE_RECLAMATION permission)"""
    service = ReclamationService(db)
    return service.create_reclamation(reclamation_request)


# ✅ SPECIFIC ROUTES FIRST (ordered by specificity)
@router.get("/pending", response_model=list[ReclamationResponse])
async def get_pending_reclamations(
    current_user: User = Depends(require_permission(Permission.READ_RECLAMATIONS)),
    db: Session = Depends(get_db)
):
    """Get pending reclamations (requires READ_RECLAMATIONS permission)"""
    service = ReclamationService(db)
    return service.get_pending_reclamations()


@router.get("/user/{user_id}", response_model=list[ReclamationResponse])
async def get_user_reclamations(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get reclamations for user"""
    service = ReclamationService(db)
    return service.get_user_reclamations(user_id)


@router.get("/", response_model=ReclamationListResponse)
async def list_reclamations(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(require_permission(Permission.READ_RECLAMATIONS)),
    db: Session = Depends(get_db)
):
    """List reclamations: filtered by user if not admin, all reclamations if admin"""
    service = ReclamationService(db)
    
    # Filter by user_id unless admin
    user_role = current_user.role if isinstance(current_user.role, str) else current_user.role.value
    if user_role == "admin":
        reclamations = service.list_reclamations(skip, limit)
    else:
        # Non-admins see only their own reclamations
        reclamations = service.get_user_reclamations(str(current_user.id))
    
    pending = [r for r in reclamations if r.status == "En attente"]
    resolved = [r for r in reclamations if r.status == "Résolue"]
    high_priority = [r for r in reclamations if r.priority == "Haute"]
    
    return ReclamationListResponse(
        total=len(reclamations),
        items=reclamations,
        pending_count=len(pending),
        resolved_count=len(resolved),
        high_priority_count=len(high_priority)
    )


# ✅ SPECIFIC SUB-ROUTES for {reclamation_id}
@router.post("/{reclamation_id}/respond", response_model=ReclamationResponse)
async def respond_to_reclamation(
    reclamation_id: str,
    respond_request: ReclamationRespondRequest,
    current_user: User = Depends(require_permission(Permission.RESPOND_RECLAMATION)),
    db: Session = Depends(get_db)
):
    """Respond to reclamation and notify creator (requires RESPOND_RECLAMATION permission)"""
    service = ReclamationService(db)
    reclamation = service.respond_to_reclamation(
        reclamation_id,
        respond_request.response,
        "Résolue",
        current_user,
        db
    )
    if not reclamation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reclamation not found")
    return reclamation


@router.post("/{reclamation_id}/mark-resolved", response_model=ReclamationResponse)
async def mark_as_resolved(
    reclamation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark reclamation as resolved (requires UPDATE_RECLAMATION permission)"""
    service = ReclamationService(db)
    reclamation = service.mark_as_resolved(reclamation_id)
    if not reclamation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reclamation not found")
    return reclamation


# ✅ PARAMETERIZED ROUTES LAST
@router.get("/{reclamation_id}", response_model=ReclamationResponse)
async def get_reclamation(
    reclamation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get reclamation details"""
    service = ReclamationService(db)
    reclamation = service.get_reclamation(reclamation_id)
    if not reclamation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reclamation not found")
    return reclamation


@router.put("/{reclamation_id}", response_model=ReclamationResponse)
async def update_reclamation(
    reclamation_id: str,
    update_request: ReclamationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update reclamation (requires ownership or admin role)"""
    service = ReclamationService(db)
    
    # Get current reclamation to check ownership
    reclamation = service.get_reclamation(reclamation_id)
    if not reclamation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reclamation not found")
    
    # ✅ OWNERSHIP: User can update if:
    # 1. User is the creator (user_id matches), OR
    # 2. User is ADMIN
    user_role = current_user.role if isinstance(current_user.role, str) else current_user.role.value
    can_update = (check_ownership(current_user, reclamation.user_id) or 
                  user_role == "admin")
    
    if not can_update:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, 
                          detail="Cannot update this reclamation")
    
    # Perform update
    updated = service.update_reclamation(reclamation_id, update_request)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reclamation not found")
    
    return updated


@router.delete("/{reclamation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_reclamation(
    reclamation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete reclamation (requires permission + ownership)"""
    service = ReclamationService(db)
    reclamation = service.get_reclamation(reclamation_id)
    
    if not reclamation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reclamation not found")
    
    # ✅ OWNERSHIP: User can delete if:
    # 1. User is the creator (user_id matches), OR
    # 2. User is ADMIN
    user_role = current_user.role if isinstance(current_user.role, str) else current_user.role.value
    can_delete = (check_ownership(current_user, reclamation.user_id) or 
                  user_role == "admin")
    
    if not can_delete:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, 
                          detail="Cannot delete this reclamation")
    
    success = service.delete_reclamation(reclamation_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reclamation not found")
