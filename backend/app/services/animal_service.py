"""Animal Service - Business logic for animal operations"""

import logging
from typing import List, Optional
from sqlalchemy.orm import Session
from app.repositories.animal_repo import AnimalRepository
from app.schemas.animal import AnimalCreateRequest, AnimalUpdateRequest, AnimalResponse, AnimalSearchRequest

logger = logging.getLogger(__name__)


class AnimalService:
    def __init__(self, db: Session):
        self.db = db
        self.animal_repo = AnimalRepository(db)
    
    def create_animal(self, animal_request: AnimalCreateRequest) -> AnimalResponse:
        """Create a new animal"""
        try:
            # Check if animal name doesn't already exist in same location
            existing = self.animal_repo.get_by_location(animal_request.location)
            for animal in existing:
                if animal.name.lower() == animal_request.name.lower():
                    logger.warning(f"Animal with name {animal_request.name} already exists in {animal_request.location}")
            
            animal_data = animal_request.dict()
            animal_data['status'] = 'Disponible'
            
            animal = self.animal_repo.create(animal_data)
            logger.info(f"Animal {animal.id} created successfully")
            return AnimalResponse.from_orm(animal)
        except Exception as e:
            logger.error(f"Error creating animal: {str(e)}")
            raise
    
    def get_animal(self, animal_id: str) -> Optional[AnimalResponse]:
        """Get animal by ID"""
        animal = self.animal_repo.get_by_id(animal_id)
        if animal:
            return AnimalResponse.from_orm(animal)
        return None
    
    def list_animals(self, skip: int = 0, limit: int = 100) -> tuple[int, List[AnimalResponse]]:
        """List all animals with pagination"""
        animals = self.animal_repo.get_all(skip, limit)
        return len(animals), [AnimalResponse.from_orm(animal) for animal in animals]
    
    def get_available_animals(self) -> List[AnimalResponse]:
        """Get available animals for adoption"""
        animals = self.animal_repo.get_adoptable()
        return [AnimalResponse.from_orm(animal) for animal in animals]
    
    def get_adopted_animals(self) -> List[AnimalResponse]:
        """Get adopted animals"""
        animals = self.animal_repo.get_adopted()
        return [AnimalResponse.from_orm(animal) for animal in animals]
    
    def get_animals_by_species(self, species: str) -> List[AnimalResponse]:
        """Get animals filtered by species"""
        animals = self.animal_repo.get_by_species(species)
        return [AnimalResponse.from_orm(animal) for animal in animals]
    
    def get_animals_by_location(self, location: str) -> List[AnimalResponse]:
        """Get animals filtered by location"""
        animals = self.animal_repo.get_by_location(location)
        return [AnimalResponse.from_orm(animal) for animal in animals]
    
    def get_animals_by_city(self, city: str) -> List[AnimalResponse]:
        """Get animals filtered by city"""
        animals = self.animal_repo.get_by_city(city)
        return [AnimalResponse.from_orm(animal) for animal in animals]
    
    def get_organization_animals(self, organization_id: str) -> List[AnimalResponse]:
        """Get all animals for an owner/creator identifier."""
        animals = self.animal_repo.get_by_organization(organization_id)
        return [AnimalResponse.from_orm(animal) for animal in animals]
    
    def search_animals(self, search_request: AnimalSearchRequest) -> tuple[int, List[AnimalResponse]]:
        """Advanced search with multiple filters"""
        animals = self.animal_repo.search(
            name=search_request.name,
            species=search_request.species,
            city=search_request.city,
            location=search_request.location,
            breed=search_request.breed,
            size=search_request.size,
            age=search_request.age,
            behavior=search_request.behavior,
            status=search_request.status,
            vaccinated=search_request.vaccinated,
            sterilized=search_request.sterilized,
            skip=search_request.skip,
            limit=search_request.limit
        )
        return len(animals), [AnimalResponse.from_orm(animal) for animal in animals]
    
    def update_animal(self, animal_id: str, update_request: AnimalUpdateRequest) -> Optional[AnimalResponse]:
        """Update animal information"""
        animal = self.animal_repo.get_by_id(animal_id)
        if not animal:
            logger.warning(f"Animal {animal_id} not found for update")
            return None
        
        update_data = update_request.dict(exclude_unset=True)
        animal = self.animal_repo.update(animal_id, update_data)
        logger.info(f"Animal {animal_id} updated successfully")
        return AnimalResponse.from_orm(animal)
    
    def mark_as_adopted(self, animal_id: str) -> Optional[AnimalResponse]:
        """Mark animal as adopted"""
        animal = self.animal_repo.mark_adopted(animal_id)
        if animal:
            logger.info(f"Animal {animal_id} marked as adopted")
            return AnimalResponse.from_orm(animal)
        return None
    
    def delete_animal(self, animal_id: str) -> bool:
        """Delete animal"""
        result = self.animal_repo.delete(animal_id)
        if result:
            logger.info(f"Animal {animal_id} deleted successfully")
        else:
            logger.warning(f"Animal {animal_id} not found for deletion")
        return result
