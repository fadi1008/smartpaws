"""Factures Endpoints - API routes for factures"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from decimal import Decimal
from ....core.dependencies import get_db, get_current_user, require_permission
from ....schemas.facture import (
    FactureCreateRequest, 
    FactureResponse, 
    FactureUpdateRequest, 
    FactureListResponse,
    FactureStatusUpdateRequest,  # ✅ NEW
    FacturePaymentRequest  # ✅ NEW
)
from ....services.facture_service import FactureService
from ....utils.permissions import Permission, UserRole
from ....models.user import User

router = APIRouter(prefix="/factures", tags=["factures"])


@router.post("/", response_model=FactureResponse, status_code=status.HTTP_201_CREATED)
async def create_facture(
    facture_request: FactureCreateRequest,
    current_user: User = Depends(require_permission(Permission.CREATE_FACTURE)),
    db: Session = Depends(get_db)
):
    """Create new facture (requires CREATE_FACTURE permission)"""
    service = FactureService(db)
    try:
        return service.create_facture(facture_request, current_user)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/pending", response_model=list[FactureResponse])
async def get_pending_factures(
    current_user: User = Depends(require_permission(Permission.READ_FACTURES)),
    db: Session = Depends(get_db)
):
    """Get pending factures (requires READ_FACTURES permission)"""
    service = FactureService(db)
    return service.get_pending_factures()


@router.get("/organization/{org_id}", response_model=list[FactureResponse])
async def get_organization_factures(
    org_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get factures for organization (requires ASSOCIATION or ADMIN role)"""
    service = FactureService(db)
    return service.get_organization_factures(org_id)


@router.get("/", response_model=FactureListResponse)
async def list_factures(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(require_permission(Permission.READ_FACTURES)),
    db: Session = Depends(get_db)
):
    """List all factures (requires READ_FACTURES permission)"""
    service = FactureService(db)
    factures = service.list_factures(skip, limit)
    pending = [f for f in factures if f.status == "En attente"]
    paid = [f for f in factures if f.status == "Payée"]
    
    total_amount = sum(f.amount for f in factures)
    paid_amount = sum(f.amount for f in paid)
    pending_amount = sum(f.amount for f in pending)
    
    return FactureListResponse(
        total=len(factures),
        items=factures,
        total_amount=total_amount,
        paid_amount=paid_amount,
        pending_amount=pending_amount
    )


@router.get("/{facture_id}", response_model=FactureResponse)
async def get_facture(
    facture_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get facture details"""
    service = FactureService(db)
    facture = service.get_facture(facture_id)
    if not facture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facture not found")
    return facture


@router.put("/{facture_id}", response_model=FactureResponse)
async def update_facture(
    facture_id: str,
    update_request: FactureUpdateRequest,
    current_user: User = Depends(require_permission(Permission.UPDATE_FACTURE)),
    db: Session = Depends(get_db)
):
    """Update facture (requires UPDATE_FACTURE permission)"""
    service = FactureService(db)
    facture = service.update_facture(facture_id, update_request)
    if not facture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facture not found")
    return facture


@router.post("/{facture_id}/mark-paid", response_model=FactureResponse)
async def mark_as_paid(
    facture_id: str,
    current_user: User = Depends(require_permission(Permission.UPDATE_FACTURE)),
    db: Session = Depends(get_db)
):
    """Mark facture as paid (requires UPDATE_FACTURE permission)"""
    service = FactureService(db)
    facture = service.mark_as_paid(facture_id)
    if not facture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facture not found")
    return facture


@router.delete("/{facture_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_facture(
    facture_id: str,
    current_user: User = Depends(require_permission(Permission.DELETE_FACTURE)),
    db: Session = Depends(get_db)
):
    """Delete facture (requires DELETE_FACTURE permission)"""
    service = FactureService(db)
    success = service.delete_facture(facture_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facture not found")


# ✅ NEW ENDPOINTS FOR PAYMENT MANAGEMENT

@router.post("/{facture_id}/update-status", response_model=FactureResponse)
async def update_facture_status(
    facture_id: str,
    status_request: FactureStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update facture status (EN_ATTENTE ↔ PAYEE)
    Only owner (organization) can modify
    """
    service = FactureService(db)
    try:
        facture = service.update_status(facture_id, status_request.status, current_user)
        return facture
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{facture_id}/update-payment", response_model=FactureResponse)
async def update_paid_amount(
    facture_id: str,
    payment_request: FacturePaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update paid amount with automatic status management:
    - Only owner (organization) can modify
    - paid_amount cannot exceed total_amount
    - Auto-sets status: PAYEE if paid_amount >= total_amount, else EN_ATTENTE
    """
    service = FactureService(db)
    try:
        facture = service.update_paid_amount(facture_id, Decimal(str(payment_request.paid_amount)), current_user)
        return facture
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
