"""Animal Repository - CRUD operations for animals"""

from sqlalchemy.orm import Session, joinedload, selectinload
from sqlalchemy import and_, or_
from app.models.animal import Animal
from typing import Optional, List


class AnimalRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def get_by_id(self, animal_id: str) -> Optional[Animal]:
        """Get animal by ID"""
        return self.db.query(Animal).options(
            joinedload(Animal.creator)
        ).filter(Animal.id == animal_id).first()
    
    def get_all(self, skip: int = 0, limit: int = 20) -> List[Animal]:
        """Get all animals with pagination - NO relationships for list view"""
        # Removed selectinload to improve performance with remote database
        return self.db.query(Animal).offset(skip).limit(limit).all()
    
    def get_by_species(self, species: str) -> List[Animal]:
        """Get animals by species"""
        return self.db.query(Animal).options(
            joinedload(Animal.creator)
        ).filter(Animal.species == species).all()
    
    def get_by_location(self, location: str) -> List[Animal]:
        """Get animals by location"""
        return self.db.query(Animal).options(
            joinedload(Animal.creator)
        ).filter(Animal.location == location).all()
    
    def get_by_city(self, city: str) -> List[Animal]:
        """Get animals by city"""
        return self.db.query(Animal).options(
            joinedload(Animal.creator)
        ).filter(Animal.city == city).all()
    
    def get_adoptable(self) -> List[Animal]:
        """Get animals available for adoption"""
        return self.db.query(Animal).options(
            joinedload(Animal.creator)
        ).filter(Animal.status == "Disponible").all()
    
    def get_adopted(self) -> List[Animal]:
        """Get adopted animals"""
        return self.db.query(Animal).options(
            joinedload(Animal.creator)
        ).filter(Animal.status == "Adopté").all()
    
    def get_by_organization(self, organization_id: str) -> List[Animal]:
        """Get animals by owner/creator id.

        The database no longer stores animals.organization_id, so we use creator_id
        as the ownership field for animal listings.
        """
        return self.db.query(Animal).options(
            joinedload(Animal.creator)
        ).filter(Animal.creator_id == organization_id).all()
    
    def search(
        self,
        name: Optional[str] = None,
        species: Optional[str] = None,
        city: Optional[str] = None,
        location: Optional[str] = None,
        breed: Optional[str] = None,
        size: Optional[str] = None,
        age: Optional[str] = None,
        behavior: Optional[str] = None,
        status: Optional[str] = None,
        vaccinated: Optional[bool] = None,
        sterilized: Optional[bool] = None,
        skip: int = 0,
        limit: int = 20
    ) -> List[Animal]:
        """Advanced search with multiple filters"""
        query = self.db.query(Animal)
        
        if name:
            query = query.filter(Animal.name.ilike(f"%{name}%"))
        if species:
            query = query.filter(Animal.species == species)
        if city:
            query = query.filter(Animal.city.ilike(f"%{city}%"))
        if location:
            query = query.filter(or_(
                Animal.location.ilike(f"%{location}%"),
                Animal.city.ilike(f"%{location}%")
            ))
        if breed:
            query = query.filter(Animal.breed.ilike(f"%{breed}%"))
        if size:
            query = query.filter(Animal.size == size)
        if age:
            query = query.filter(Animal.age.ilike(f"%{age}%"))
        if behavior:
            query = query.filter(Animal.behavior.ilike(f"%{behavior}%"))
        if status:
            query = query.filter(Animal.status == status)
        if vaccinated is not None:
            query = query.filter(Animal.vaccinated == vaccinated)
        if sterilized is not None:
            query = query.filter(Animal.sterilized == sterilized)
        
        return query.offset(skip).limit(limit).all()
    
    def create(self, animal_data: dict) -> Animal:
        """Create new animal"""
        db_animal = Animal(**animal_data)
        self.db.add(db_animal)
        self.db.commit()
        self.db.refresh(db_animal)
        return db_animal
    
    def update(self, animal_id: str, data: dict) -> Optional[Animal]:
        """Update animal"""
        animal = self.get_by_id(animal_id)
        if not animal:
            return None
        for key, value in data.items():
            if hasattr(animal, key) and key != 'id':
                setattr(animal, key, value)
        self.db.commit()
        self.db.refresh(animal)
        return animal
    
    def delete(self, animal_id: str) -> bool:
        """Delete animal"""
        animal = self.get_by_id(animal_id)
        if not animal:
            return False
        self.db.delete(animal)
        self.db.commit()
        return True
    
    def mark_adopted(self, animal_id: str) -> Optional[Animal]:
        """Mark animal as adopted"""
        return self.update(animal_id, {"status": "Adopté"})
