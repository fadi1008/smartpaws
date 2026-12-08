"""Signalement Repository - CRUD operations for signalements"""

from sqlalchemy.orm import Session, joinedload, selectinload
from sqlalchemy import func, text
from app.models.signalement import Signalement
from typing import Optional, List


class SignalementRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def get_by_id(self, signalement_id: str) -> Optional[Signalement]:
        """Get signalement by ID"""
        return self.db.query(Signalement).options(
            joinedload(Signalement.reporter),
            joinedload(Signalement.assigned_to)
        ).filter(Signalement.id == signalement_id).first()
    
    def get_all(self, skip: int = 0, limit: int = 20):
        """Get all signalements with pagination, returns (total_count, items)
        
        OPTIMIZED: Fetch limit+1 to detect if more exist, avoiding expensive COUNT query
        """
        # Fetch one extra to know if there are more pages
        items_with_extra = self.db.query(Signalement).order_by(Signalement.created_at.desc()).offset(skip).limit(limit + 1).all()
        
        has_more = len(items_with_extra) > limit
        items = items_with_extra[:limit]
        
        # For total: if this is first page and we don't have extras, count = len(items)
        # If we have extras, we know count > skip + limit
        # Estimate: If has_more, total is at least skip + limit + 1
        if not has_more and skip == 0:
            total = len(items)  # Exact count for first page when <limit items
        else:
            # For other cases, fetch from cache or estimate
            # FALLBACK: Just return minimum guaranteed total
            total = skip + len(items) + (1 if has_more else 0)
        
        return total, items
    
    def get_by_status(self, status: str) -> List[Signalement]:
        """Get signalements by status"""
        return self.db.query(Signalement).options(
            joinedload(Signalement.reporter),
            joinedload(Signalement.assigned_to)
        ).filter(Signalement.status == status).all()
    
    def get_by_user(self, user_id: str, skip: int = 0, limit: int = 20):
        """Get signalements by user with pagination - returns (total_count, items)"""
        total = self.db.query(Signalement).filter(Signalement.reporter_id == user_id).count()
        items = self.db.query(Signalement).filter(Signalement.reporter_id == user_id).order_by(Signalement.created_at.desc()).offset(skip).limit(limit).all()
        return total, items
    
    def get_pending(self, skip: int = 0, limit: int = 20):
        """Get pending signalements with pagination - returns (total_count, items)"""
        total = self.db.query(Signalement).filter(Signalement.status == "En attente").count()
        items = self.db.query(Signalement).filter(Signalement.status == "En attente").order_by(Signalement.created_at.desc()).offset(skip).limit(limit).all()
        return total, items
    
    def get_by_location(self, location: str) -> List[Signalement]:
        """Get signalements by location"""
        return self.db.query(Signalement).options(
            joinedload(Signalement.reporter),
            joinedload(Signalement.assigned_to)
        ).filter(Signalement.location == location).all()
    
    def create(self, signalement_data: dict) -> Signalement:
        """Create new signalement"""
        db_signalement = Signalement(**signalement_data)
        self.db.add(db_signalement)
        self.db.commit()
        self.db.refresh(db_signalement)
        return db_signalement
    
    def update(self, signalement_id: str, data: dict) -> Optional[Signalement]:
        """Update signalement"""
        signalement = self.get_by_id(signalement_id)
        if not signalement:
            return None
        for key, value in data.items():
            if hasattr(signalement, key) and key != 'id':
                setattr(signalement, key, value)
        self.db.commit()
        self.db.refresh(signalement)
        return signalement
    
    def delete(self, signalement_id: str) -> bool:
        """Delete signalement"""
        signalement = self.get_by_id(signalement_id)
        if not signalement:
            return False
        self.db.delete(signalement)
        self.db.commit()
        return True
    
    def assign_signalement(self, signalement_id: str, volunteer_id: str) -> Optional[Signalement]:
        """Assign signalement to volunteer"""
        return self.update(signalement_id, {"assigned_to_id": volunteer_id})
    
    def change_status(self, signalement_id: str, status: str) -> Optional[Signalement]:
        """Change signalement status"""
        return self.update(signalement_id, {"status": status})
