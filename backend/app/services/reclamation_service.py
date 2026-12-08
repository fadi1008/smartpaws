"""Reclamation Service - Business logic for reclamations"""

import logging
from typing import List, Optional
from sqlalchemy.orm import Session
from app.repositories.reclamation_repo import ReclamationRepository
from app.schemas.reclamation import ReclamationCreateRequest, ReclamationUpdateRequest, ReclamationResponse

logger = logging.getLogger(__name__)


class ReclamationService:
    def __init__(self, db: Session):
        self.db = db
        self.reclamation_repo = ReclamationRepository(db)
    
    def create_reclamation(self, reclamation_request: ReclamationCreateRequest) -> ReclamationResponse:
        """Create new reclamation"""
        try:
            reclamation_data = reclamation_request.dict()
            reclamation_data['status'] = 'En attente'
            
            reclamation = self.reclamation_repo.create(reclamation_data)
            logger.info(f"Reclamation {reclamation.id} created by user {reclamation_request.user_id}")
            return ReclamationResponse.from_orm(reclamation)
        except Exception as e:
            logger.error(f"Error creating reclamation: {str(e)}")
            raise
    
    def get_reclamation(self, reclamation_id: str) -> Optional[ReclamationResponse]:
        """Get reclamation by ID"""
        reclamation = self.reclamation_repo.get_by_id(reclamation_id)
        if reclamation:
            return ReclamationResponse.from_orm(reclamation)
        return None
    
    def list_reclamations(self, skip: int = 0, limit: int = 100) -> List[ReclamationResponse]:
        """List all reclamations"""
        reclamations = self.reclamation_repo.get_all(skip, limit)
        return [ReclamationResponse.from_orm(r) for r in reclamations]
    
    def get_pending_reclamations(self) -> List[ReclamationResponse]:
        """Get pending reclamations"""
        reclamations = self.reclamation_repo.get_pending()
        return [ReclamationResponse.from_orm(r) for r in reclamations]
    
    def get_user_reclamations(self, user_id: str) -> List[ReclamationResponse]:
        """Get reclamations for user"""
        reclamations = self.reclamation_repo.get_by_user(user_id)
        return [ReclamationResponse.from_orm(r) for r in reclamations]
    
    def get_reclamations_by_status(self, status: str) -> List[ReclamationResponse]:
        """Get reclamations by status"""
        reclamations = self.reclamation_repo.get_by_status(status)
        return [ReclamationResponse.from_orm(r) for r in reclamations]
    
    def respond_to_reclamation(self, reclamation_id: str, response: str, status: str = "Résolue", admin_user=None, db=None) -> Optional[ReclamationResponse]:
        """Respond to reclamation and send notification to creator"""
        try:
            reclamation = self.reclamation_repo.get_by_id(reclamation_id)
            if not reclamation:
                logger.warning(f"Reclamation {reclamation_id} not found")
                return None
            
            reclamation = self.reclamation_repo.respond_to_reclamation(reclamation_id, response, status)
            logger.info(f"Reclamation {reclamation_id} responded to")
            
            # Send notification to reclamation creator
            if admin_user and db and reclamation and reclamation.user_id:
                try:
                    from app.services.notification_service import NotificationService
                    notification_service = NotificationService(db)
                    notification_service.notify_user(
                        user_id=str(reclamation.user_id),
                        title="📩 Réponse à votre réclamation",
                        message=f"Votre réclamation \"{reclamation.subject}\" a reçu une réponse",
                        notification_type="Info",
                        related_id=reclamation_id,
                        related_type="Reclamation"
                    )
                    logger.info(f"Notification sent to user {reclamation.user_id} for reclamation {reclamation_id}")
                except Exception as e:
                    logger.warning(f"Failed to send notification for reclamation {reclamation_id}: {str(e)}")
            
            return ReclamationResponse.from_orm(reclamation)
        except Exception as e:
            logger.error(f"Error responding to reclamation: {str(e)}")
            raise
    
    def update_reclamation(self, reclamation_id: str, update_request: ReclamationUpdateRequest) -> Optional[ReclamationResponse]:
        """Update reclamation"""
        reclamation = self.reclamation_repo.get_by_id(reclamation_id)
        if not reclamation:
            logger.warning(f"Reclamation {reclamation_id} not found")
            return None
        
        update_data = update_request.dict(exclude_unset=True)
        reclamation = self.reclamation_repo.update(reclamation_id, update_data)
        logger.info(f"Reclamation {reclamation_id} updated")
        return ReclamationResponse.from_orm(reclamation)
    
    def mark_as_resolved(self, reclamation_id: str) -> Optional[ReclamationResponse]:
        """Mark reclamation as resolved"""
        reclamation = self.reclamation_repo.mark_reclamation_resolved(reclamation_id)
        if reclamation:
            logger.info(f"Reclamation {reclamation_id} marked as resolved")
            return ReclamationResponse.from_orm(reclamation)
        return None
    
    def delete_reclamation(self, reclamation_id: str) -> bool:
        """Delete reclamation"""
        result = self.reclamation_repo.delete(reclamation_id)
        if result:
            logger.info(f"Reclamation {reclamation_id} deleted")
        return result
