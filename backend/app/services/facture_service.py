"""Facture Service - Business logic for factures"""

import logging
from typing import List, Optional
from decimal import Decimal
from datetime import datetime
from sqlalchemy.orm import Session
from app.models.association import Association
from app.models.user import User, UserRole
from app.repositories.facture_repo import FactureRepository
from app.schemas.facture import FactureCreateRequest, FactureUpdateRequest, FactureResponse

logger = logging.getLogger(__name__)


class FactureService:
    def __init__(self, db: Session):
        self.db = db
        self.facture_repo = FactureRepository(db)

    def _normalize_user_role(self, user: User) -> str:
        return user.role if isinstance(user.role, str) else getattr(user.role, "value", str(user.role))

    def _get_or_create_association_for_user(self, user: User) -> str:
        """Ensure an association-role user is linked to a valid associations row."""
        existing_association_id = getattr(user, "association_id", None)
        if existing_association_id:
            association = self.db.query(Association).filter(Association.id == existing_association_id).first()
            if association:
                return str(association.id)

        # Reuse association by email if it already exists.
        association = self.db.query(Association).filter(Association.email == user.email).first()
        if association:
            user.association_id = association.id
            self.db.flush()
            return str(association.id)

        # Create a new association record from user profile.
        association = Association(
            name=user.name or "Association",
            email=user.email,
            phone=user.phone,
            address=user.location,
            city=None,
            website=None,
            description=f"Association account for {user.name or user.email}",
            search_preferences={},
        )
        self.db.add(association)
        self.db.flush()

        user.association_id = association.id
        self.db.flush()
        logger.info("Linked user %s to new association %s", user.id, association.id)
        return str(association.id)

    def _resolve_facture_organization_id(self, requested_organization_id: str, current_user: Optional[User]) -> str:
        """Resolve and validate organization_id for facture creation."""
        organization_id = requested_organization_id
        if current_user:
            role_value = self._normalize_user_role(current_user)
            if role_value == UserRole.ASSOCIATION.value:
                # Association users must always create factures in their own association scope.
                organization_id = self._get_or_create_association_for_user(current_user)

        association = self.db.query(Association).filter(Association.id == organization_id).first()
        if not association:
            raise ValueError("Association introuvable pour cette facture")

        return str(organization_id)

    def _can_manage_facture(self, current_user: User, facture_organization_id: str) -> bool:
        role_value = self._normalize_user_role(current_user)
        if role_value == UserRole.ADMIN.value:
            return True

        if role_value != UserRole.ASSOCIATION.value:
            return False

        current_assoc_id = getattr(current_user, "association_id", None)
        if current_assoc_id and str(facture_organization_id) == str(current_assoc_id):
            return True

        # Legacy fallback: old rows may store a user id in organization_id.
        if str(facture_organization_id) == str(current_user.id):
            return True

        # Fallback by association email matching the current user email.
        association = self.db.query(Association).filter(Association.id == facture_organization_id).first()
        if association and association.email and current_user.email:
            return association.email.lower() == current_user.email.lower()

        return False
    
    def create_facture(self, facture_request: FactureCreateRequest, current_user: Optional[User] = None) -> FactureResponse:
        """Create new facture"""
        try:
            facture_data = facture_request.dict()
            facture_data['status'] = 'EN_ATTENTE'  # ✅ New status format
            facture_data['paid_amount'] = Decimal('0')  # ✅ Initialize paid_amount
            facture_data.pop('tva_rate', None)
            facture_data.pop('total_amount', None)
            facture_data['organization_id'] = self._resolve_facture_organization_id(
                facture_data['organization_id'],
                current_user,
            )
            
            facture = self.facture_repo.create(facture_data)
            logger.info(f"Facture {facture.id} ({facture.invoice_number}) created for organization {facture.organization_id}")
            return FactureResponse.from_orm(facture)
        except Exception as e:
            logger.error(f"Error creating facture: {str(e)}")
            raise
    
    def get_facture(self, facture_id: str) -> Optional[FactureResponse]:
        """Get facture by ID"""
        facture = self.facture_repo.get_by_id(facture_id)
        if facture:
            return FactureResponse.from_orm(facture)
        return None
    
    def list_factures(self, skip: int = 0, limit: int = 100) -> List[FactureResponse]:
        """List all factures"""
        factures = self.facture_repo.get_all(skip, limit)
        return [FactureResponse.from_orm(f) for f in factures]
    
    def get_organization_factures(self, organization_id: str) -> List[FactureResponse]:
        """Get factures for organization"""
        factures = self.facture_repo.get_by_organization(organization_id)
        return [FactureResponse.from_orm(f) for f in factures]
    
    def get_pending_factures(self) -> List[FactureResponse]:
        """Get pending factures"""
        factures = self.facture_repo.get_pending_payment()
        return [FactureResponse.from_orm(f) for f in factures]
    
    def get_factures_by_status(self, status: str) -> List[FactureResponse]:
        """Get factures by status"""
        factures = self.facture_repo.get_by_status(status)
        return [FactureResponse.from_orm(f) for f in factures]
    
    def calculate_total(self, facture_id: str) -> Optional[Decimal]:
        """Calculate total amount for facture"""
        facture = self.facture_repo.get_by_id(facture_id)
        if not facture:
            return None
        return Decimal(str(facture.amount))
    
    def mark_as_paid(self, facture_id: str) -> Optional[FactureResponse]:
        """Mark facture as paid"""
        try:
            facture = self.facture_repo.mark_facture_paid(facture_id)
            if facture:
                logger.info(f"Facture {facture_id} marked as paid")
                return FactureResponse.from_orm(facture)
            return None
        except Exception as e:
            logger.error(f"Error marking facture as paid: {str(e)}")
            raise
    
    def update_facture(self, facture_id: str, update_request: FactureUpdateRequest) -> Optional[FactureResponse]:
        """Update facture"""
        facture = self.facture_repo.get_by_id(facture_id)
        if not facture:
            logger.warning(f"Facture {facture_id} not found")
            return None
        
        update_data = update_request.dict(exclude_unset=True)
        update_data.pop('tva_rate', None)
        update_data.pop('total_amount', None)
        facture = self.facture_repo.update(facture_id, update_data)
        logger.info(f"Facture {facture_id} updated")
        return FactureResponse.from_orm(facture)
    
    def delete_facture(self, facture_id: str) -> bool:
        """Delete facture"""
        result = self.facture_repo.delete(facture_id)
        if result:
            logger.info(f"Facture {facture_id} deleted")
        return result
    
    def get_sum_pending_factures(self, organization_id: str) -> Decimal:
        """Get sum of pending factures for organization"""
        factures = self.get_organization_factures(organization_id)
        total = Decimal('0')
        for facture in factures:
            if facture.status == "EN_ATTENTE":
                total += Decimal(str(facture.amount))
        return total
    
    # ✅ CRITICAL: New payment management methods
    def update_paid_amount(self, facture_id: str, paid_amount: Decimal, current_user: User) -> FactureResponse:
        """
        Update paid_amount with business logic:
        - Only owner (organization) can modify
        - paid_amount cannot exceed amount
        - Auto-set status: PAYEE if paid_amount >= amount, else EN_ATTENTE
        """
        facture = self.facture_repo.get_by_id(facture_id)
        if not facture:
            raise ValueError(f"Facture {facture_id} not found")
        
        # ✅ RBAC: Verify current_user is the owner
        if not self._can_manage_facture(current_user, str(facture.organization_id)):
            raise ValueError("Seul le propriétaire de la facture peut modifier le montant payé")
        
        # ✅ Validation: paid_amount cannot exceed amount
        total = Decimal(str(facture.amount))
        if paid_amount > total:
            raise ValueError(f"Le montant payé ({paid_amount}) ne peut pas dépasser le total ({total})")
        
        if paid_amount < 0:
            raise ValueError("Le montant payé ne peut pas être négatif")
        
        # ✅ Update paid_amount and auto-set status
        new_status = "PAYEE" if paid_amount >= total else "EN_ATTENTE"
        
        update_data = {
            "paid_amount": paid_amount,
            "status": new_status
        }
        
        # If moving to PAYEE, set paid_date
        if new_status == "PAYEE" and facture.status != "PAYEE":
            update_data["paid_date"] = datetime.utcnow()
        
        facture = self.facture_repo.update(facture_id, update_data)
        logger.info(f"Facture {facture_id}: paid_amount updated to {paid_amount}, status set to {new_status}")
        return FactureResponse.from_orm(facture)
    
    def update_status(self, facture_id: str, new_status: str, current_user: User) -> FactureResponse:
        """
        Update facture status with business logic:
        - Only owner (organization) can modify
        - Only allow EN_ATTENTE ↔ PAYEE transitions
        - Owner/admin manual status override is allowed
        """
        facture = self.facture_repo.get_by_id(facture_id)
        if not facture:
            raise ValueError(f"Facture {facture_id} not found")
        
        # ✅ Validate status value
        if new_status not in ["EN_ATTENTE", "PAYEE"]:
            raise ValueError("Le statut doit être EN_ATTENTE ou PAYEE")
        
        # ✅ RBAC: Verify current_user is the owner
        if not self._can_manage_facture(current_user, str(facture.organization_id)):
            raise ValueError("Seul le propriétaire de la facture peut modifier le statut")
        
        update_data = {"status": new_status}
        
        # If moving to PAYEE, set paid_date
        if new_status == "PAYEE" and facture.status != "PAYEE":
            update_data["paid_date"] = datetime.utcnow()
        
        facture = self.facture_repo.update(facture_id, update_data)
        logger.info(f"Facture {facture_id} status updated to {new_status}")
        return FactureResponse.from_orm(facture)
