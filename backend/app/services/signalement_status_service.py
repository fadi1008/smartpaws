"""
Signalement Status Management Service
Handles state transitions with proper permissions and anti-abuse measures
"""

from datetime import datetime
from sqlalchemy.orm import Session
from fastapi import HTTPException, status as http_status
from typing import Optional
from ..models.signalement import Signalement
from ..models.user import User
from ..schemas.signalement import SignalementResponse
import logging

logger = logging.getLogger(__name__)

class SignalementStatusService:
    """Business logic for signalement state management"""
    
    def __init__(self, db: Session):
        self.db = db
    
    def can_take_charge(self, signalement: Signalement, current_user: User) -> tuple[bool, str]:
        """
        ✅ Check if user can take charge of a signalement
        
        Rules:
        - User must be benevole or association
        - Status must be EN_ATTENTE
        - No one else should be assigned
        - Must be same region
        - Reporter cannot take charge of their own signalement
        """
        # ✅ NEW: Reporter cannot take charge
        if current_user.id == signalement.reporter_id:
            return False, "Le reporter ne peut pas traiter son propre signalement"
        
        # Check role - use get_role_value() to get string value
        role_value = current_user.get_role_value()
        if role_value not in ["benevole", "association"]:
            return False, "Seuls les bénévoles et associations peuvent prendre en charge"
        
        # Check status - support both old and new formats
        if signalement.status not in ["EN_ATTENTE", "En attente"]:
            return False, f"Impossible : le signalement est déjà {signalement.status}"
        
        # Check if already assigned (atomic check)
        if signalement.assigned_to_id is not None:
            return False, "Ce signalement est déjà assigné"
        
        # Check region (if both have it set)
        if current_user.region and signalement.region:
            if current_user.region != signalement.region:
                return False, f"Votre région ({current_user.region}) ne correspond pas au signalement ({signalement.region})"
        
        return True, "OK"
    
    def take_charge(self, signalement: Signalement, current_user: User) -> SignalementResponse:
        """
        📍 User takes charge of signalement
        EN_ATTENTE → ASSIGNE
        
        ⚡ Race condition prevention: Uses atomic UPDATE to ensure no two users
        can take the same signalement when both click simultaneously
        """
        can_do, reason = self.can_take_charge(signalement, current_user)
        if not can_do:
            raise HTTPException(
                status_code=http_status.HTTP_403_FORBIDDEN,
                detail=reason
            )
        
        # ⚡ ATOMIC UPDATE: Only update if status is still EN_ATTENTE and not assigned
        # This prevents race condition where two users both see the signalement as EN_ATTENTE
        # Support both old format "En attente" and new format "EN_ATTENTE"
        from sqlalchemy import update, or_
        stmt = update(Signalement).where(
            (Signalement.id == signalement.id) &
            (or_(Signalement.status == "EN_ATTENTE", Signalement.status == "En attente")) &
            (Signalement.assigned_to_id.is_(None))
        ).values(
            status="ASSIGNE",
            assigned_to_id=current_user.id,
            confirmed_at=None
        )
        
        result = self.db.execute(stmt)
        self.db.commit()
        
        # Check if update actually happened (row count > 0)
        if result.rowcount == 0:
            # Someone else took it between our check and update
            raise HTTPException(
                status_code=http_status.HTTP_409_CONFLICT,
                detail="Ce signalement vient d'être assigné par un autre intervenant"
            )
        
        # Fetch the updated signalement from DB
        updated_signalement = self.db.query(Signalement).filter(Signalement.id == signalement.id).first()
        if not updated_signalement:
            raise HTTPException(
                status_code=http_status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Erreur: impossible de récupérer le signalement mis à jour"
            )
        
        logger.info(f"✅ {current_user.id} took charge of signalement {signalement.id}")
        
        # 🔔 Send notifications to BOTH reporter and intervenant
        logger.info(f"🔔 About to send notifications for signalement {signalement.id}")
        try:
            from .notification_service import NotificationService
            notification_svc = NotificationService(self.db)
            
            # Verify reporter_id is set
            if not updated_signalement.reporter_id:
                logger.error(f"❌ CRITICAL: Signalement {signalement.id} has NO reporter_id! Cannot notify owner.")
                logger.error(f"   Signalement data: reporter_id={updated_signalement.reporter_id}, assigned_to_id={updated_signalement.assigned_to_id}")
            
            # Send notifications
            result = notification_svc.notify_assignment(updated_signalement, "assigned")
            logger.info(f"✅ Notifications sent successfully: {result} notification(s) created")
            
            if result < 2:
                logger.warning(f"⚠️ Expected 2 notifications (reporter + intervenant), got {result}")
        except Exception as e:
            logger.error(f"⚠️ Failed to send assignment notification: {str(e)}", exc_info=True)
            # Don't fail the entire operation if notification fails
        
        return SignalementResponse.from_orm(updated_signalement)
    
    def can_confirm_presence(self, signalement: Signalement, current_user: User) -> tuple[bool, str]:
        """
        ✅ Check if user can confirm their presence
        
        Rules:
        - Status must be ASSIGNE
        - Assigned to current user
        - Reporter cannot confirm
        """
        # ✅ NEW: Reporter cannot confirm
        if current_user.id == signalement.reporter_id:
            return False, "Le reporter ne peut pas confirmer la présence"
        
        # Check status - support both formats
        if signalement.status not in ["ASSIGNE", "Assignée"]:
            return False, f"Impossible de confirmer : le signalement est {signalement.status}"
        
        # Check if assigned to current user
        if signalement.assigned_to_id != current_user.id:
            return False, "Ce signalement ne vous est pas assigné"
        
        return True, "OK"
    
    def confirm_presence(self, signalement: Signalement, current_user: User) -> SignalementResponse:
        """
        ✅ User confirms their presence
        ASSIGNE → EN_COURS
        Set confirmed_at = now
        """
        can_do, reason = self.can_confirm_presence(signalement, current_user)
        if not can_do:
            raise HTTPException(
                status_code=http_status.HTTP_403_FORBIDDEN,
                detail=reason
            )
        
        # Update state
        signalement.status = "EN_COURS"
        signalement.confirmed_at = datetime.utcnow()
        
        self.db.commit()
        self.db.refresh(signalement)
        
        logger.info(f"✅ {current_user.id} confirmed presence on {signalement.id}")
        
        # 🔔 Send notification to reporter that intervenant is on site
        try:
            from .notification_service import NotificationService
            notification_svc = NotificationService(self.db)
            notification_svc.notify_assignment(signalement, "confirmed")
        except Exception as e:
            logger.error(f"⚠️ Failed to send confirmation notification: {str(e)}")
            # Don't fail the entire operation if notification fails
        
        return SignalementResponse.from_orm(signalement)
    
    def can_mark_resolved(self, signalement: Signalement, current_user: User) -> tuple[bool, str]:
        """
        ✅ Check if user can mark as resolved
        
        Rules:
        - Status must be EN_COURS
        - Assigned to current user
        - Reporter cannot mark as resolved
        """
        # ✅ NEW: Reporter cannot mark resolved
        if current_user.id == signalement.reporter_id:
            return False, "Le reporter ne peut pas marquer comme résolu"
        
        # Check status - support both formats
        if signalement.status not in ["EN_COURS", "Traitée"]:
            return False, f"Impossible de marquer comme résolu : le signalement est {signalement.status}"
        
        # Check if assigned to current user
        if signalement.assigned_to_id != current_user.id:
            return False, "Ce signalement ne vous est pas assigné"
        
        return True, "OK"
    
    def mark_resolved(self, signalement: Signalement, current_user: User) -> SignalementResponse:
        """
        ✅ Mark signalement as resolved
        EN_COURS → RESOLU
        """
        can_do, reason = self.can_mark_resolved(signalement, current_user)
        if not can_do:
            raise HTTPException(
                status_code=http_status.HTTP_403_FORBIDDEN,
                detail=reason
            )
        
        # Update state
        signalement.status = "RESOLU"
        signalement.assigned_to_id = None  # Clear assignment
        
        self.db.commit()
        self.db.refresh(signalement)
        
        logger.info(f"✅ {current_user.id} marked {signalement.id} as resolved")
        
        # 🔔 Send notification to reporter that signalement is resolved
        try:
            from .notification_service import NotificationService
            notification_svc = NotificationService(self.db)
            notification_svc.notify_assignment(signalement, "resolved")
        except Exception as e:
            logger.error(f"⚠️ Failed to send resolution notification: {str(e)}")
            # Don't fail the entire operation if notification fails
        
        return SignalementResponse.from_orm(signalement)
    
    def check_expired_assignments(self) -> int:
        """
        ⏰ Background job kept for compatibility.

        The expires_at column has been removed from the database schema,
        so there is nothing to expire here anymore.
        """
        return 0
    
    def can_cancel_assignment(self, signalement: Signalement, current_user: User) -> tuple[bool, str]:
        """
        ✅ Check if user can cancel their assignment
        
        Rules:
        - Status must be ASSIGNE
        - User must be the one assigned
        - Reporter cannot cancel
        """
        # ✅ NEW: Reporter cannot cancel
        if current_user.id == signalement.reporter_id:
            return False, "Le reporter ne peut pas annuler l'assignation"
        
        # Check status - support both formats
        if signalement.status not in ["ASSIGNE", "Assignée"]:
            return False, f"Impossible d'annuler : le signalement n'est pas assigné (status: {signalement.status})"
        
        # Check if user is the one assigned
        if signalement.assigned_to_id != current_user.id:
            return False, "Ce signalement ne vous est pas assigné, vous ne pouvez pas l'annuler"
        
        return True, "OK"
    
    def cancel_assignment(self, signalement: Signalement, current_user: User) -> SignalementResponse:
        """
        ❌ User cancels their assignment
        ASSIGNE → EN_ATTENTE
        Release the assignment back to the pool
        """
        can_do, reason = self.can_cancel_assignment(signalement, current_user)
        if not can_do:
            raise HTTPException(
                status_code=http_status.HTTP_403_FORBIDDEN,
                detail=reason
            )
        
        # Update state
        old_assignee = current_user.id
        signalement.status = "EN_ATTENTE"
        signalement.assigned_to_id = None
        signalement.confirmed_at = None
        
        self.db.commit()
        self.db.refresh(signalement)
        
        logger.info(f"✅ {old_assignee} cancelled assignment for signalement {signalement.id}")
        
        # 🔔 Send notification to reporter that assignment was released
        try:
            from .notification_service import NotificationService
            notification_svc = NotificationService(self.db)
            notification_svc.notify_assignment(signalement, "released")
        except Exception as e:
            logger.error(f"⚠️ Failed to send release notification: {str(e)}")
            # Don't fail the entire operation if notification fails
        
        return SignalementResponse.from_orm(signalement)
