"""Contribution repository - CRUD operations for facture participation requests."""

from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.models.contribution import Contribution, ContributionRequest
from typing import Optional, List


class ContributionRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def get_by_id(self, contribution_id: str) -> Optional[ContributionRequest]:
        """Get contribution request by ID"""
        return self.db.query(Contribution).filter(Contribution.id == contribution_id).first()

    def get_by_id_for_update(self, contribution_id: str) -> Optional[ContributionRequest]:
        """Get contribution request by ID with a row lock when supported by the DB."""
        return (
            self.db.query(Contribution)
            .filter(Contribution.id == contribution_id)
            .with_for_update()
            .first()
        )
    
    def get_all(self, skip: int = 0, limit: int = 100) -> List[ContributionRequest]:
        """Get all contribution requests with pagination"""
        return self.db.query(Contribution).order_by(desc(Contribution.created_at)).offset(skip).limit(limit).all()
    
    def get_by_facture(self, facture_id: str) -> List[ContributionRequest]:
        """Get all contribution requests for a facture"""
        return self.db.query(Contribution).filter(Contribution.facture_id == facture_id).order_by(desc(Contribution.created_at)).all()

    def get_by_facture_for_update(self, facture_id: str) -> List[ContributionRequest]:
        """Get all contribution requests for a facture with a row lock when supported."""
        return (
            self.db.query(Contribution)
            .filter(Contribution.facture_id == facture_id)
            .with_for_update()
            .all()
        )
    
    def get_by_contributor(self, contributor_id: str) -> List[ContributionRequest]:
        """Get all contribution requests made by a user"""
        return self.db.query(Contribution).filter(Contribution.contributor_id == contributor_id).order_by(desc(Contribution.created_at)).all()
    
    def get_by_organization(self, organization_id: str) -> List[ContributionRequest]:
        """Get all contribution requests for factures owned by organization"""
        return self.db.query(Contribution).filter(Contribution.owner_organization_id == organization_id).order_by(desc(Contribution.created_at)).all()
    
    def get_by_status(self, status: str) -> List[ContributionRequest]:
        """Get contribution requests by status"""
        return self.db.query(Contribution).filter(Contribution.status == status).all()
    
    def get_by_facture_and_status(self, facture_id: str, status: str) -> List[ContributionRequest]:
        """Get contribution requests for a facture with specific status"""
        return self.db.query(Contribution).filter(
            Contribution.facture_id == facture_id,
            Contribution.status == status
        ).all()

    def get_by_facture_and_contributor(self, facture_id: str, contributor_id: str, status: str | None = None) -> Optional[ContributionRequest]:
        """Get an existing contribution by facture and contributor (optionally filtered by status)."""
        query = self.db.query(Contribution).filter(
            Contribution.facture_id == facture_id,
            Contribution.contributor_id == contributor_id,
        )
        if status is not None:
            query = query.filter(Contribution.status == status)
        return query.order_by(desc(Contribution.created_at)).first()

    def get_facture_contribution_totals(self, facture_id: str) -> dict:
        """Get contribution totals grouped by status for a facture."""
        contributions = self.get_by_facture(facture_id)
        totals = {
            "accepted": sum((c.proposed_amount or 0) for c in contributions if c.status == "Acceptée"),
            "pending": sum((c.proposed_amount or 0) for c in contributions if c.status == "En attente"),
            "rejected": sum((c.proposed_amount or 0) for c in contributions if c.status == "Refusée"),
        }
        return {
            **totals,
            "count": len(contributions),
        }
    
    def create(self, contribution_data: dict) -> ContributionRequest:
        """Create new contribution request"""
        db_contribution = Contribution(**contribution_data)
        self.db.add(db_contribution)
        self.db.commit()
        self.db.refresh(db_contribution)
        return db_contribution
    
    def update(self, contribution_id: str, data: dict) -> Optional[ContributionRequest]:
        """Update contribution request"""
        contribution = self.get_by_id(contribution_id)
        if not contribution:
            return None
        for key, value in data.items():
            if hasattr(contribution, key) and key != 'id':
                setattr(contribution, key, value)
        self.db.commit()
        self.db.refresh(contribution)
        return contribution
    
    def delete(self, contribution_id: str) -> bool:
        """Delete contribution request"""
        contribution = self.get_by_id(contribution_id)
        if not contribution:
            return False
        self.db.delete(contribution)
        self.db.commit()
        return True
    
    def mark_as_responded(self, contribution_id: str, status: str, response_message: str = None) -> Optional[ContributionRequest]:
        """Mark contribution request as responded"""
        from datetime import datetime
        return self.update(contribution_id, {
            "status": status,
            "response_message": response_message,
            "responded_at": datetime.utcnow()
        })
    
    def get_pending_notifications(self) -> List[ContributionRequest]:
        """Get contribution requests that need to send notifications"""
        return self.db.query(ContributionRequest).filter(ContributionRequest.notification_sent == False).all()
    
    def mark_notification_sent(self, contribution_id: str) -> Optional[ContributionRequest]:
        """Mark notification as sent"""
        return self.update(contribution_id, {"notification_sent": True})
