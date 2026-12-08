"""Adoption Repository - CRUD operations for adoptions"""

from sqlalchemy.orm import Session, joinedload, selectinload
from app.models.adoption import Adoption
from typing import Optional, List


class AdoptionRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def get_by_id(self, adoption_id: str) -> Optional[Adoption]:
        """Get adoption by ID"""
        return self.db.query(Adoption).options(
            joinedload(Adoption.animal),
            joinedload(Adoption.requester)
        ).filter(Adoption.id == adoption_id).first()
    
    def get_all(self, skip: int = 0, limit: int = 20) -> List[Adoption]:
        """Get all adoptions with pagination - NO relationships for list view"""
        # Removed selectinload to improve performance with remote database
        return self.db.query(Adoption).offset(skip).limit(limit).all()
    
    def get_by_status(self, status: str) -> List[Adoption]:
        """Get adoptions by status"""
        return self.db.query(Adoption).options(
            joinedload(Adoption.animal),
            joinedload(Adoption.requester)
        ).filter(Adoption.status == status).all()
    
    def get_by_user(self, user_id: str) -> List[Adoption]:
        """Get adoptions by user (requester_id)"""
        return self.db.query(Adoption).options(
            joinedload(Adoption.animal),
            joinedload(Adoption.requester)
        ).filter(Adoption.requester_id == user_id).all()
    
    def get_by_animal(self, animal_id: str) -> List[Adoption]:
        """Get adoptions by animal"""
        return self.db.query(Adoption).options(
            joinedload(Adoption.animal),
            joinedload(Adoption.requester)
        ).filter(Adoption.animal_id == animal_id).all()
    
    def get_pending(self) -> List[Adoption]:
        """Get pending adoptions"""
        return self.db.query(Adoption).options(
            joinedload(Adoption.animal),
            joinedload(Adoption.requester)
        ).filter(Adoption.status == "En attente").all()
    
    def create(self, adoption_data: dict) -> Adoption:
        """Create new adoption"""
        db_adoption = Adoption(**adoption_data)
        self.db.add(db_adoption)
        self.db.commit()
        self.db.refresh(db_adoption)
        return db_adoption
    
    def update(self, adoption_id: str, data: dict) -> Optional[Adoption]:
        """Update adoption"""
        adoption = self.get_by_id(adoption_id)
        if not adoption:
            return None
        for key, value in data.items():
            if hasattr(adoption, key) and key != 'id':
                setattr(adoption, key, value)
        self.db.commit()
        self.db.refresh(adoption)
        return adoption
    
    def delete(self, adoption_id: str) -> bool:
        """Delete adoption"""
        adoption = self.get_by_id(adoption_id)
        if not adoption:
            return False
        self.db.delete(adoption)
        self.db.commit()
        return True
    
    def approve_adoption(self, adoption_id: str) -> Optional[Adoption]:
        """Approve adoption"""
        return self.update(adoption_id, {"status": "Approuvée"})
    
    def reject_adoption(self, adoption_id: str, reason: str = None) -> Optional[Adoption]:
        """Reject adoption"""
        data = {"status": "Rejetée"}
        if reason:
            data["rejection_reason"] = reason
        return self.update(adoption_id, data)
