"""Adoption Service - Business logic for adoptions"""

import logging
from typing import List, Optional
from sqlalchemy.orm import Session
from app.repositories.adoption_repo import AdoptionRepository
from app.schemas.adoption import AdoptionCreateRequest, AdoptionUpdateRequest, AdoptionResponse

logger = logging.getLogger(__name__)


class AdoptionService:
    def __init__(self, db: Session):
        self.db = db
        self.adoption_repo = AdoptionRepository(db)
    
    def create_adoption(self, adoption_data: dict) -> AdoptionResponse:
        """Create new adoption request"""
        try:
            # Check if user already has pending adoption for same animal
            requester_id = adoption_data.get('requester_id')
            animal_id = adoption_data.get('animal_id')
            
            existing = self.adoption_repo.get_by_animal(animal_id)
            for adoption in existing:
                if adoption.requester_id == requester_id and adoption.status == "En attente":
                    logger.warning(f"User {requester_id} already has pending adoption for animal {animal_id}")
            
            adoption_data['status'] = 'En attente'
            
            adoption = self.adoption_repo.create(adoption_data)
            logger.info(f"Adoption {adoption.id} created by user {requester_id}")
            return AdoptionResponse.from_orm(adoption)
        except Exception as e:
            logger.error(f"Error creating adoption: {str(e)}")
            raise
    
    def get_adoption(self, adoption_id: str) -> Optional[AdoptionResponse]:
        """Get adoption by ID"""
        adoption = self.adoption_repo.get_by_id(adoption_id)
        if adoption:
            return AdoptionResponse.from_orm(adoption)
        return None
    
    def list_adoptions(self, skip: int = 0, limit: int = 100) -> List[AdoptionResponse]:
        """List all adoptions"""
        adoptions = self.adoption_repo.get_all(skip, limit)
        return [AdoptionResponse.from_orm(a) for a in adoptions]
    
    def get_pending_adoptions(self) -> List[AdoptionResponse]:
        """Get pending adoption requests"""
        adoptions = self.adoption_repo.get_pending()
        return [AdoptionResponse.from_orm(a) for a in adoptions]
    
    def get_user_adoptions(self, user_id: str) -> List[AdoptionResponse]:
        """Get adoptions for specific user"""
        adoptions = self.adoption_repo.get_by_user(user_id)
        return [AdoptionResponse.from_orm(a) for a in adoptions]
    
    def get_animal_adoptions(self, animal_id: str) -> List[AdoptionResponse]:
        """Get adoption requests for specific animal"""
        adoptions = self.adoption_repo.get_by_animal(animal_id)
        return [AdoptionResponse.from_orm(a) for a in adoptions]
    
    def approve_adoption(self, adoption_id: str, notes: str = None) -> Optional[AdoptionResponse]:
        """Approve adoption request"""
        try:
            adoption = self.adoption_repo.get_by_id(adoption_id)
            if not adoption:
                logger.warning(f"Adoption {adoption_id} not found")
                return None
            
            data = {"status": "Approuvée"}
            if notes:
                data["approval_notes"] = notes
            
            adoption = self.adoption_repo.update(adoption_id, data)
            logger.info(f"Adoption {adoption_id} approved")
            return AdoptionResponse.from_orm(adoption)
        except Exception as e:
            logger.error(f"Error approving adoption: {str(e)}")
            raise
    
    def reject_adoption(self, adoption_id: str, reason: str) -> Optional[AdoptionResponse]:
        """Reject adoption request"""
        try:
            adoption = self.adoption_repo.get_by_id(adoption_id)
            if not adoption:
                logger.warning(f"Adoption {adoption_id} not found")
                return None
            
            adoption = self.adoption_repo.reject_adoption(adoption_id, reason)
            logger.info(f"Adoption {adoption_id} rejected: {reason}")
            return AdoptionResponse.from_orm(adoption)
        except Exception as e:
            logger.error(f"Error rejecting adoption: {str(e)}")
            raise
    
    def update_adoption(self, adoption_id: str, update_request: AdoptionUpdateRequest) -> Optional[AdoptionResponse]:
        """Update adoption"""
        adoption = self.adoption_repo.get_by_id(adoption_id)
        if not adoption:
            logger.warning(f"Adoption {adoption_id} not found")
            return None
        
        update_data = update_request.dict(exclude_unset=True)
        adoption = self.adoption_repo.update(adoption_id, update_data)
        logger.info(f"Adoption {adoption_id} updated")
        return AdoptionResponse.from_orm(adoption)
    
    def delete_adoption(self, adoption_id: str) -> bool:
        """Delete adoption"""
        result = self.adoption_repo.delete(adoption_id)
        if result:
            logger.info(f"Adoption {adoption_id} deleted")
        return result
