"""Animals Endpoints - API routes for animal operations"""

from fastapi import APIRouter, Depends, HTTPException, status, Query, Response
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user, get_current_user_optional, require_permission, require_role
from ....core.exceptions import PermissionDeniedError
from ....schemas.animal import AnimalCreateRequest, AnimalResponse, AnimalUpdateRequest, AnimalListResponse, AnimalSearchRequest
from ....services.animal_service import AnimalService
from ....utils.permissions import Permission
from ....models.user import User

router = APIRouter(prefix="/animals", tags=["animals"])


@router.post("/", response_model=AnimalResponse, status_code=status.HTTP_201_CREATED)
async def create_animal(
    animal_request: AnimalCreateRequest,
    current_user: User = Depends(require_permission(Permission.CREATE_ANIMAL)),
    db: Session = Depends(get_db)
):
    """Create new animal (requires CREATE_ANIMAL permission)"""
    service = AnimalService(db)
    
    # Set creator_id to the current user's ID
    animal_request.creator_id = current_user.id
    
    return service.create_animal(animal_request)


# Specific routes MUST come before parameterized routes like /{animal_id}
@router.get("/search", response_model=AnimalListResponse)
async def search_animals(
    name: str = Query(None),
    species: str = Query(None),
    city: str = Query(None),
    location: str = Query(None),
    breed: str = Query(None),
    size: str = Query(None),
    age: str = Query(None),
    behavior: str = Query(None),
    status: str = Query(None),
    vaccinated: bool = Query(None),
    sterilized: bool = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=500),
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Advanced search with multiple filters (public - visitors allowed)"""
    service = AnimalService(db)
    search_request = AnimalSearchRequest(
        name=name,
        species=species,
        city=city,
        location=location,
        breed=breed,
        size=size,
        age=age,
        behavior=behavior,
        status=status,
        vaccinated=vaccinated,
        sterilized=sterilized,
        skip=skip,
        limit=limit
    )
    _, animals = service.search_animals(search_request)
    return AnimalListResponse(
        total=len(animals),
        items=animals
    )


@router.get("/available", response_model=list[AnimalResponse])
async def get_available_animals(
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Get animals available for adoption (public - visitors allowed)"""
    service = AnimalService(db)
    return service.get_available_animals()


@router.get("/adopted", response_model=list[AnimalResponse])
async def get_adopted_animals(
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Get adopted animals (public - visitors allowed)"""
    service = AnimalService(db)
    return service.get_adopted_animals()


@router.get("/species/{species}", response_model=list[AnimalResponse])
async def get_animals_by_species(
    species: str,
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Get animals filtered by species (public - visitors allowed)"""
    service = AnimalService(db)
    return service.get_animals_by_species(species)


@router.get("/", response_model=AnimalListResponse)
async def list_animals(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=500),
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    response: Response = None
):
    """List all animals with pagination (public - visitors allowed)"""
    service = AnimalService(db)
    _, animals = service.list_animals(skip, limit)
    
    # Add cache headers - cache for 60 seconds
    response.headers["Cache-Control"] = "public, max-age=60"
    
    return AnimalListResponse(
        total=len(animals),
        items=animals
    )


@router.get("/{animal_id}", response_model=AnimalResponse)
async def get_animal(
    animal_id: str,
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """Get animal details (public - visitors allowed)"""
    service = AnimalService(db)
    animal = service.get_animal(animal_id)
    if not animal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Animal not found")
    return animal


@router.put("/{animal_id}", response_model=AnimalResponse)
async def update_animal(
    animal_id: str,
    update_request: AnimalUpdateRequest,
    current_user: User = Depends(require_permission(Permission.UPDATE_ANIMAL)),
    db: Session = Depends(get_db)
):
    """Update animal (requires UPDATE_ANIMAL permission)"""
    service = AnimalService(db)
    animal = service.update_animal(animal_id, update_request)
    if not animal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Animal not found")
    return animal


@router.delete("/{animal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_animal(
    animal_id: str,
    current_user: User = Depends(require_permission(Permission.DELETE_ANIMAL)),
    db: Session = Depends(get_db)
):
    """Delete animal (requires DELETE_ANIMAL permission)"""
    service = AnimalService(db)
    success = service.delete_animal(animal_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Animal not found")


@router.post("/{animal_id}/adopt", response_model=AnimalResponse)
async def mark_as_adopted(
    animal_id: str,
    current_user: User = Depends(require_permission(Permission.UPDATE_ANIMAL)),
    db: Session = Depends(get_db)
):
    """Mark animal as adopted (requires UPDATE_ANIMAL permission)"""
    service = AnimalService(db)
    animal = service.mark_as_adopted(animal_id)
    if not animal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Animal not found")
    return animal
