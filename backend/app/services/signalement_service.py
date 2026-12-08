"""Signalement Service - Business logic for signalements"""

import logging
from typing import List, Optional
from sqlalchemy.orm import Session
from app.repositories.signalement_repo import SignalementRepository
from app.schemas.signalement import SignalementCreateRequest, SignalementUpdateRequest, SignalementResponse

logger = logging.getLogger(__name__)


class SignalementService:
    def __init__(self, db: Session):
        self.db = db
        self.signalement_repo = SignalementRepository(db)
    
    def create_signalement(self, signalement_request: SignalementCreateRequest, current_user) -> SignalementResponse:
        """Create a new signalement (animal distress report)"""
        try:
            signalement_data = signalement_request.dict()
            
            # ✅ Extract region before removing location_details
            region = signalement_data.get("region")
            
            # ✅ Remove extra fields that are only used in schema validation
            signalement_data.pop("location_details", None)  # Used for validation, not stored
            
            # ✅ Only keep fields that exist in the Signalement model
            # IMPORTANT: Keep 'region' field for regional notifications
            valid_fields = {
                "species", "description", "location", "region",
                "priority", "images_urls"
            }
            signalement_data = {k: v for k, v in signalement_data.items() if k in valid_fields}
            
            signalement_data['status'] = 'EN_ATTENTE'  # ✅ Use correct enum value
            signalement_data['reporter_id'] = current_user.id  # Set the reporter from authenticated user
            
            # 🌍 Create the signalement
            signalement = self.signalement_repo.create(signalement_data)
            logger.info(f"✅ Signalement {signalement.id} created by user {current_user.id} in region: {region}")
            
            # 🔔 Send regional notifications to all intervenants in the same region
            from app.services.notification_service import NotificationService
            notification_service = NotificationService(self.db)
            notifications_count = notification_service.notify_region_intervenants(signalement)
            logger.info(f"📢 Sent {notifications_count} regional notifications for signalement {signalement.id}")
            
            return SignalementResponse.from_orm(signalement)
        except Exception as e:
            logger.error(f"Error creating signalement: {str(e)}")
            raise
    
    def get_signalement(self, signalement_id: str) -> Optional[SignalementResponse]:
        """Get signalement by ID"""
        signalement = self.signalement_repo.get_by_id(signalement_id)
        if signalement:
            return SignalementResponse.from_orm(signalement)
        return None
    
    def list_signalements(self, skip: int = 0, limit: int = 100):
        """List all signalements - returns (total_count, items)"""
        total, signalements = self.signalement_repo.get_all(skip, limit)
        return total, signalements
    
    def get_pending_signalements(self, skip: int = 0, limit: int = 100):
        """Get pending signalements with pagination - returns (total_count, items)"""
        total, signalements = self.signalement_repo.get_pending(skip, limit)
        return total, signalements
    
    def get_user_signalements(self, user_id: str, skip: int = 0, limit: int = 100):
        """Get signalements reported by user with pagination - returns (total_count, items)"""
        total, signalements = self.signalement_repo.get_by_user(user_id, skip, limit)
        return total, signalements
    
    def get_signalements_by_location(self, location: str) -> List[SignalementResponse]:
        """Get signalements by location"""
        signalements = self.signalement_repo.get_by_location(location)
        return [SignalementResponse.from_orm(s) for s in signalements]
    
    def assign_signalement(self, signalement_id: str, volunteer_id: str) -> Optional[SignalementResponse]:
        """Assign signalement to volunteer"""
        try:
            signalement = self.signalement_repo.assign_signalement(signalement_id, volunteer_id)
            if signalement:
                # Update status to Assignée when assigned
                signalement = self.signalement_repo.change_status(signalement_id, "Assignée")
                logger.info(f"Signalement {signalement_id} assigned to volunteer {volunteer_id}")
                return SignalementResponse.from_orm(signalement)
            return None
        except Exception as e:
            logger.error(f"Error assigning signalement: {str(e)}")
            raise
    
    def update_signalement(self, signalement_id: str, update_request: SignalementUpdateRequest) -> Optional[SignalementResponse]:
        """Update signalement"""
        signalement = self.signalement_repo.get_by_id(signalement_id)
        if not signalement:
            logger.warning(f"Signalement {signalement_id} not found")
            return None
        
        update_data = update_request.dict(exclude_unset=True)
        signalement = self.signalement_repo.update(signalement_id, update_data)
        logger.info(f"Signalement {signalement_id} updated")
        return SignalementResponse.from_orm(signalement)
    
    def mark_as_treated(self, signalement_id: str) -> Optional[SignalementResponse]:
        """Mark signalement as treated"""
        signalement = self.signalement_repo.change_status(signalement_id, "Traitée")
        if signalement:
            logger.info(f"Signalement {signalement_id} marked as treated")
            return SignalementResponse.from_orm(signalement)
        return None
    
    def delete_signalement(self, signalement_id: str) -> bool:
        """Delete signalement"""
        result = self.signalement_repo.delete(signalement_id)
        if result:
            logger.info(f"Signalement {signalement_id} deleted")
        return result
