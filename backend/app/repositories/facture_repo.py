"""Facture Repository - CRUD operations for factures"""

from sqlalchemy.orm import Session
from app.models.facture import Facture
from typing import Optional, List


class FactureRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def get_by_id(self, facture_id: str) -> Optional[Facture]:
        """Get facture by ID"""
        return self.db.query(Facture).filter(Facture.id == facture_id).first()
    
    def get_all(self, skip: int = 0, limit: int = 100) -> List[Facture]:
        """Get all factures with pagination"""
        return self.db.query(Facture).offset(skip).limit(limit).all()
    
    def get_by_status(self, status: str) -> List[Facture]:
        """Get factures by status"""
        return self.db.query(Facture).filter(Facture.status == status).all()
    
    def get_by_organization(self, organization_id: str) -> List[Facture]:
        """Get factures by organization"""
        return self.db.query(Facture).filter(Facture.organization_id == organization_id).all()
    
    def get_pending_payment(self) -> List[Facture]:
        """Get factures pending payment"""
        return self.db.query(Facture).filter(Facture.status == "En attente").all()
    
    def create(self, facture_data: dict) -> Facture:
        """Create new facture"""
        facture_data = {key: value for key, value in facture_data.items() if key not in {"tva_rate", "total_amount"}}
        db_facture = Facture(**facture_data)
        self.db.add(db_facture)
        self.db.commit()
        self.db.refresh(db_facture)
        return db_facture
    
    def update(self, facture_id: str, data: dict) -> Optional[Facture]:
        """Update facture"""
        facture = self.get_by_id(facture_id)
        if not facture:
            return None
        for key, value in data.items():
            if key in {"tva_rate", "total_amount"}:
                continue
            if hasattr(facture, key) and key != 'id':
                setattr(facture, key, value)
        self.db.commit()
        self.db.refresh(facture)
        return facture
    
    def delete(self, facture_id: str) -> bool:
        """Delete facture"""
        facture = self.get_by_id(facture_id)
        if not facture:
            return False
        self.db.delete(facture)
        self.db.commit()
        return True
    
    def mark_facture_paid(self, facture_id: str) -> Optional[Facture]:
        """Mark facture as paid"""
        return self.update(facture_id, {"status": "Payée"})
    
    def calculate_total(self, facture_id: str) -> Optional[float]:
        """Calculate total for facture"""
        facture = self.get_by_id(facture_id)
        if not facture:
            return None
        return facture.amount
