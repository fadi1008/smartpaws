"""
Signalement Status Endpoints
Endpoints for managing signalement state transitions with proper permissions
"""

from fastapi import APIRouter, Depends, HTTPException, status as http_status
from sqlalchemy.orm import Session
from typing import Optional
from ..dependencies import get_current_user, get_db
from ..models.user import User
from ..schemas.signalement import SignalementResponse
from ..services.signalement_service import SignalementService
from ..services.signalement_status_service import SignalementStatusService
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/signalements", tags=["signalements"])


@router.post("/{signalement_id}/take-charge", response_model=SignalementResponse)
async def take_charge(
    signalement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    📍 Intervenant (benevole/association) takes charge of a signalement
    
    EN_ATTENTE → ASSIGNE
    
    Requirements:
    - Current user must be benevole or association
    - Signalement must be EN_ATTENTE
    - User must be in same region
    
    Sets 15min timeout - must confirm presence within 15 minutes
    """
    svc = SignalementService(db)
    signalement = svc.get_signalement(signalement_id)
    
    if not signalement:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Signalement not found"
        )
    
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
    
    Requirements:
    - Current user must be assigned to this signalement
    - Signalement must be ASSIGNE
    - Assignment must not be expired
    
    This means the intervenant has:
    - Arrived at the location
    - Seen the animal
    - Is ready to help or take action
    """
    svc = SignalementService(db)
    signalement = svc.get_signalement(signalement_id)
    
    if not signalement:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Signalement not found"
        )
    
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
    
    Requirements:
    - Current user must be assigned to this signalement
    - Signalement must be EN_COURS (confirmed presence)
    
    This means the issue has been:
    - Animal helped
    - Animal rescued/transported
    - Animal placed to safety
    - Or situation resolved
    """
    svc = SignalementService(db)
    signalement = svc.get_signalement(signalement_id)
    
    if not signalement:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Signalement not found"
        )
    
    status_svc = SignalementStatusService(db)
    return status_svc.mark_resolved(signalement, current_user)


@router.post("/{signalement_id}/cancel-assignment")
async def cancel_assignment(
    signalement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ❌ Intervenant cancels their assignment (if not yet confirmed)
    
    ASSIGNE → EN_ATTENTE
    
    Requirements:
    - Current user must be assigned to this signalement
    - Signalement must be ASSIGNE (not yet confirmed)
    - Signalement must not be expired
    
    Returns assignment to EN_ATTENTE so another intervenant can take it
    """
    svc = SignalementService(db)
    signalement = svc.get_signalement(signalement_id)
    
    if not signalement:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Signalement not found"
        )
    
    # Check permissions
    if signalement.status != "ASSIGNE":
        raise HTTPException(
            status_code=http_status.HTTP_400_BAD_REQUEST,
            detail=f"Can only cancel ASSIGNE signalements, current: {signalement.status}"
        )
    
    if signalement.assigned_to_id != current_user.id:
        raise HTTPException(
            status_code=http_status.HTTP_403_FORBIDDEN,
            detail="This signalement is not assigned to you"
        )
    
    # Release
    signalement.status = "EN_ATTENTE"
    signalement.assigned_to_id = None
    signalement.confirmed_at = None
    
    db.commit()
    db.refresh(signalement)
    
    logger.info(f"❌ {current_user.id} cancelled assignment for {signalement_id}")
    
    return {
        "success": True,
        "message": "Assignment cancelled, signalement released to others"
    }
