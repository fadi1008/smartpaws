"""Reclamation Repository - CRUD operations for reclamations"""

from sqlalchemy.orm import Session
from app.models.reclamation import Reclamation
from typing import Optional, List


class ReclamationRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def get_by_id(self, reclamation_id: str) -> Optional[Reclamation]:
        """Get reclamation by ID"""
        return self.db.query(Reclamation).filter(Reclamation.id == reclamation_id).first()
    
    def get_all(self, skip: int = 0, limit: int = 100) -> List[Reclamation]:
        """Get all reclamations with pagination"""
        return self.db.query(Reclamation).offset(skip).limit(limit).all()
    
    def get_by_status(self, status: str) -> List[Reclamation]:
        """Get reclamations by status"""
        return self.db.query(Reclamation).filter(Reclamation.status == status).all()
    
    def get_by_user(self, user_id: str) -> List[Reclamation]:
        """Get reclamations by user"""
        return self.db.query(Reclamation).filter(Reclamation.user_id == user_id).all()
    
    def get_pending(self) -> List[Reclamation]:
        """Get pending reclamations"""
        return self.db.query(Reclamation).filter(Reclamation.status == "Ouverte").all()
    
    def create(self, reclamation_data: dict) -> Reclamation:
        """Create new reclamation"""
        db_reclamation = Reclamation(**reclamation_data)
        self.db.add(db_reclamation)
        self.db.commit()
        self.db.refresh(db_reclamation)
        return db_reclamation
    
    def update(self, reclamation_id: str, data: dict) -> Optional[Reclamation]:
        """Update reclamation"""
        reclamation = self.get_by_id(reclamation_id)
        if not reclamation:
            return None
        for key, value in data.items():
            if hasattr(reclamation, key) and key != 'id':
                setattr(reclamation, key, value)
        self.db.commit()
        self.db.refresh(reclamation)
        return reclamation
    
    def delete(self, reclamation_id: str) -> bool:
        """Delete reclamation"""
        reclamation = self.get_by_id(reclamation_id)
        if not reclamation:
            return False
        self.db.delete(reclamation)
        self.db.commit()
        return True
    
    def respond_to_reclamation(self, reclamation_id: str, response: str, status: str = "Résolue") -> Optional[Reclamation]:
        """Respond to reclamation"""
        data = {
            "response": response,
            "status": status
        }
        return self.update(reclamation_id, data)
    
    def mark_reclamation_resolved(self, reclamation_id: str) -> Optional[Reclamation]:
        """Mark reclamation as resolved"""
        return self.update(reclamation_id, {"status": "Résolue"})
