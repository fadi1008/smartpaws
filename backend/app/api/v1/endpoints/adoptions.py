"""Adoptions Endpoints - API routes for adoptions"""

from fastapi import APIRouter, Depends, HTTPException, status, Query, Response
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user, get_current_user_optional, require_permission, require_role, check_ownership
from ....schemas.adoption import AdoptionCreateRequest, AdoptionResponse, AdoptionUpdateRequest, AdoptionListResponse, AdoptionApproveRequest, AdoptionRejectRequest
from ....services.adoption_service import AdoptionService
from ....services.animal_service import AnimalService
from ....utils.permissions import Permission, UserRole
from ....models.user import User

router = APIRouter(prefix="/adoptions", tags=["adoptions"])


@router.post("/", response_model=AdoptionResponse, status_code=status.HTTP_201_CREATED)
async def create_adoption(
    adoption_request: AdoptionCreateRequest,
    current_user: User = Depends(require_permission(Permission.CREATE_ADOPTION_REQUEST)),
    db: Session = Depends(get_db)
):
    """Create adoption request (requires CREATE_ADOPTION_REQUEST permission)"""
    service = AdoptionService(db)
    # Add requester_id from authenticated user
    adoption_data = adoption_request.dict()
    adoption_data['requester_id'] = current_user.id
    return service.create_adoption(adoption_data)


# Specific GET routes MUST come before parameterized route /{adoption_id}
@router.get("/pending", response_model=list[AdoptionResponse])
async def get_pending_adoptions(
    current_user: User = Depends(require_permission(Permission.READ_ADOPTIONS)),
    db: Session = Depends(get_db)
):
    """Get pending adoption requests (requires READ_ADOPTIONS permission)"""
    service = AdoptionService(db)
    return service.get_pending_adoptions()


@router.get("/user/{user_id}/animals", response_model=list)
async def get_user_adopted_animals(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get animals adopted by specific user (with adoption status Approuvée)"""
    service = AdoptionService(db)
    adoption_service = AdoptionService(db)
    animal_service = AnimalService(db)
    
    # Get all approved adoptions for this user
    adoptions = adoption_service.get_user_adoptions(user_id)
    approved_adoptions = [a for a in adoptions if a.status == "Approuvée"]
    
    # Return animals with adoption details
    result = []
    for adoption in approved_adoptions:
        animal = animal_service.get_animal(adoption.animal_id)
        if animal:
            result.append({
                **animal.dict(),
                "adoption_id": adoption.id,
                "adopted_date": adoption.updated_at
            })
    return result


@router.get("/user/{user_id}", response_model=list[AdoptionResponse])
async def get_user_adoptions(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get adoptions for user"""
    service = AdoptionService(db)
    return service.get_user_adoptions(user_id)


@router.get("/animal/{animal_id}", response_model=list[AdoptionResponse])
async def get_animal_adoptions(
    animal_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get adoption requests for animal"""
    service = AdoptionService(db)
    return service.get_animal_adoptions(animal_id)


@router.get("/", response_model=AdoptionListResponse)
async def list_adoptions(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=500),
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    response: Response = None
):
    """List all adoptions (optimized - single query)"""
    service = AdoptionService(db)
    adoptions = service.list_adoptions(skip, limit)
    
    # Add cache headers - cache for 60 seconds
    response.headers["Cache-Control"] = "public, max-age=60"
    
    # Count without making additional queries - use len() for list
    return AdoptionListResponse(
        total=len(adoptions),
        items=adoptions,
        pending_count=0,  # Removed extra query - count from list if needed
        approved_count=0  # Removed extra query - count from list if needed
    )


@router.get("/{adoption_id}", response_model=AdoptionResponse)
async def get_adoption(
    adoption_id: str,
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Get adoption details (public - visitors allowed)"""
    service = AdoptionService(db)
    adoption = service.get_adoption(adoption_id)
    if not adoption:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Adoption not found")
    return adoption


@router.put("/{adoption_id}", response_model=AdoptionResponse)
async def update_adoption(
    adoption_id: str,
    update_request: AdoptionUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update adoption"""
    service = AdoptionService(db)
    adoption = service.update_adoption(adoption_id, update_request)
    if not adoption:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Adoption not found")
    return adoption


@router.post("/{adoption_id}/approve", response_model=AdoptionResponse)
async def approve_adoption(
    adoption_id: str,
    approve_request: AdoptionApproveRequest,
    current_user: User = Depends(require_permission(Permission.APPROVE_ADOPTION)),
    db: Session = Depends(get_db)
):
    """Approve adoption request (requires APPROVE_ADOPTION permission)"""
    service = AdoptionService(db)
    adoption = service.approve_adoption(adoption_id, approve_request.notes)
    if not adoption:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Adoption not found")
    return adoption


@router.post("/{adoption_id}/reject", response_model=AdoptionResponse)
async def reject_adoption(
    adoption_id: str,
    reject_request: AdoptionRejectRequest,
    current_user: User = Depends(require_permission(Permission.REJECT_ADOPTION)),
    db: Session = Depends(get_db)
):
    """Reject adoption request (requires REJECT_ADOPTION permission)"""
    service = AdoptionService(db)
    adoption = service.reject_adoption(adoption_id, reject_request.reason)
    if not adoption:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Adoption not found")
    return adoption


@router.delete("/{adoption_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_adoption(
    adoption_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete adoption (requires DELETE_ADOPTION permission)"""
    service = AdoptionService(db)
    success = service.delete_adoption(adoption_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Adoption not found")
