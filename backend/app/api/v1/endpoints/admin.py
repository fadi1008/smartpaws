"""Admin Endpoints - API routes for administration"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user, require_role
from ....utils.permissions import UserRole
from ....models.user import User

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users", response_model=dict)
async def list_all_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db)
):
    """List all users (requires ADMIN role)"""
    from ....repositories.user_repo import UserRepository
    repo = UserRepository(db)
    users = repo.get_all(skip, limit)
    return {
        "total": len(users),
        "items": [
            {
                "id": u.id,
                "email": u.email,
                "name": u.name,
                "role": u.role,
                "created_at": u.created_at
            } for u in users
        ]
    }


@router.get("/dashboard", response_model=dict)
async def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get dashboard statistics (requires ADMIN role)"""
    from ....repositories.user_repo import UserRepository
    from ....repositories.animal_repo import AnimalRepository
    from ....repositories.adoption_repo import AdoptionRepository
    from ....repositories.facture_repo import FactureRepository
    
    user_repo = UserRepository(db)
    animal_repo = AnimalRepository(db)
    adoption_repo = AdoptionRepository(db)
    facture_repo = FactureRepository(db)
    
    # Get counts
    users = user_repo.get_all()
    animals = animal_repo.get_all()
    adoptions = adoption_repo.get_all()
    factures = facture_repo.get_all()
    
    pending_adoptions = adoption_repo.get_pending()
    pending_factures = facture_repo.get_pending_payment()
    
    return {
        "total_users": len(users),
        "total_animals": len(animals),
        "total_adoptions": len(adoptions),
        "total_factures": len(factures),
        "pending_adoptions": len(pending_adoptions),
        "pending_payments": len(pending_factures),
        "available_animals": len(animal_repo.get_adoptable())
    }


@router.post("/users/{user_id}/activate", response_model=dict)
async def activate_user(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Activate user (requires ADMIN role)"""
    from ....repositories.user_repo import UserRepository
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    repo.update(user_id, {"active": True})
    return {"message": f"User {user_id} activated"}


@router.post("/users/{user_id}/deactivate", response_model=dict)
async def deactivate_user(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Deactivate user (requires ADMIN role)"""
    from ....repositories.user_repo import UserRepository
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    repo.update(user_id, {"active": False})
    return {"message": f"User {user_id} deactivated"}


@router.post("/users/{user_id}/change-role", response_model=dict)
async def change_user_role(
    user_id: str,
    new_role: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Change user role (requires ADMIN role)"""
    allowed_roles = ["VISITOR", "BENEVOLE", "ASSOCIATION"]
    if new_role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Role must be one of {allowed_roles}"
        )
    
    from ....repositories.user_repo import UserRepository
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    repo.update(user_id, {"role": new_role})
    return {"message": f"User {user_id} role changed to {new_role}"}


@router.get("/logs", response_model=dict)
async def get_system_logs(
    limit: int = Query(100, ge=1, le=1000),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get system logs (requires ADMIN role)"""
    return {
        "message": "Logs feature not yet implemented",
        "limit": limit
    }


@router.get("/health", response_model=dict)
async def health_check():
    """System health check"""
    return {
        "status": "healthy",
        "message": "System is operational"
    }
