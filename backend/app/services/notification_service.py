"""Notification Service - Business logic for notifications"""

import logging
import asyncio
from typing import List, Optional
from sqlalchemy.orm import Session
from app.repositories.notification_repo import NotificationRepository
from app.models.notification import Notification
from app.schemas.notification import NotificationCreateRequest, NotificationUpdateRequest, NotificationResponse

logger = logging.getLogger(__name__)

# 🎨 Mapping emojis for animals and priorities
ANIMAL_EMOJIS = {
    "chien": "🐶",
    "chat": "🐱",
    "autre": "🐾",
}

PRIORITY_EMOJIS = {
    "critique": "🔴",
    "haute": "⚠️",
    "normale": "🟡",
    "basse": "🟢",
}

def get_animal_emoji(species: str) -> str:
    """Get emoji for animal species (case-insensitive)"""
    if not species:
        return "🐾"
    species_lower = species.lower().strip()
    return ANIMAL_EMOJIS.get(species_lower, "🐾")

def get_priority_emoji(priority: str) -> str:
    """Get emoji for priority level (case-insensitive)"""
    if not priority:
        return "🟡"
    priority_lower = priority.lower().strip()
    return PRIORITY_EMOJIS.get(priority_lower, "🟡")


class NotificationService:
    def __init__(self, db: Session):
        self.db = db
        self.notification_repo = NotificationRepository(db)

    def notify_user(
        self,
        user_id: str,
        title: str,
        message: str,
        notification_type: str = "Info",
        link: Optional[str] = None,
        related_id: Optional[str] = None,
        push_data: Optional[dict] = None,
    ) -> Optional[NotificationResponse]:
        """Create an in-app notification and trigger push delivery."""
        try:
            notification = self.notification_repo.create(
                {
                    "user_id": user_id,
                    "title": title,
                    "message": message,
                    "type": notification_type,
                    "link": link,
                    "related_id": related_id,
                    "read": False,
                }
            )

            self._send_push_notification_async(
                user_id=user_id,
                title=title,
                body=message,
                data=push_data or {},
            )

            logger.info(f"Notification sent to user {user_id} ({notification.id})")
            return NotificationResponse.from_orm(notification)
        except Exception as e:
            logger.error(f"Error notifying user {user_id}: {str(e)}", exc_info=True)
            raise
    
    def _send_push_notification_async(self, user_id: str, title: str, body: str, data: dict = None):
        """
        🔔 Send push notifications to all devices of a user (fire-and-forget)
        Non-blocking send - notifications sent in background
        """
        try:
            from app.services.push_notification_service import PushNotificationService
            
            # Create push service and send (non-blocking)
            push_service = PushNotificationService(self.db)
            result = push_service.send_to_user(
                user_id=user_id,
                title=title,
                body=body,
                data=data or {}
            )
            
            if result.get("success"):
                logger.info(f"📱 Push notifications sent to user {user_id}: {result.get('message')}")
            else:
                logger.debug(f"⚠️ Push notification not sent to user {user_id}: {result.get('message')}")
            
        except Exception as e:
            # Catch all errors to prevent push failures from breaking main notification flow
            logger.error(f"❌ Error sending push notification: {str(e)}", exc_info=True)
    
    def create_notification(self, notification_request: NotificationCreateRequest) -> NotificationResponse:
        """Create new notification"""
        try:
            notification_data = notification_request.dict()
            notification_data['read'] = False
            
            notification = self.notification_repo.create(notification_data)
            logger.info(f"Notification {notification.id} created for user {notification_request.user_id}")
            return NotificationResponse.from_orm(notification)
        except Exception as e:
            logger.error(f"Error creating notification: {str(e)}")
            raise
    
    def get_notification(self, user_id: str, notification_id: str) -> Optional[NotificationResponse]:
        """Get notification by ID ensuring ownership

        Raises PermissionError when notification exists but does not belong to user.
        Returns None when notification does not exist.
        """
        notification = self.notification_repo.get_by_id(notification_id)
        if not notification:
            return None
        if str(notification.user_id) != str(user_id):
            raise PermissionError("Access to notification denied")
        return NotificationResponse.from_orm(notification)
    
    def list_notifications(self, skip: int = 0, limit: int = 100) -> List[NotificationResponse]:
        """List all notifications"""
        notifications = self.notification_repo.get_all(skip, limit)
        return [NotificationResponse.from_orm(n) for n in notifications]
    
    def get_user_notifications(self, user_id: str, skip: int = 0, limit: int = 50) -> tuple[int, List[NotificationResponse]]:
        """Get notifications for user with unread count (optimized - single query for unread count)"""
        notifications = self.notification_repo.get_by_user(user_id, skip, limit)
        # ✅ Use optimized COUNT instead of loading all objects
        unread_count = self.notification_repo.get_unread_count(user_id)
        return unread_count, [NotificationResponse.from_orm(n) for n in notifications]
    
    def get_unread_notifications(self, user_id: str, skip: int = 0, limit: int = 50) -> List[NotificationResponse]:
        """Get unread notifications for user with pagination"""
        notifications = self.notification_repo.get_unread(user_id, skip, limit)
        return [NotificationResponse.from_orm(n) for n in notifications]
    
    def get_unread_count(self, user_id: str) -> int:
        """Get count of unread notifications for user (direct database COUNT)"""
        return self.notification_repo.get_unread_count(user_id)
    
    def mark_as_read(self, *args) -> Optional[NotificationResponse]:
        """Mark notification as read.

        Supports two signatures for backward compatibility:
        - mark_as_read(notification_id)
        - mark_as_read(user_id, notification_id)

        When called with (user_id, notification_id) ownership is enforced.
        When called with (notification_id,) it behaves like the legacy helper (no ownership check).
        """
        try:
            if len(args) == 1:
                # legacy: mark_by_id
                notification_id = args[0]
                notification = self.notification_repo.mark_as_read(notification_id)
                if notification:
                    logger.info(f"Notification {notification_id} marked as read (legacy)")
                    return NotificationResponse.from_orm(notification)
                return None

            if len(args) == 2:
                user_id, notification_id = args
                notification = self.notification_repo.get_by_id(notification_id)
                if not notification:
                    return None
                if str(notification.user_id) != str(user_id):
                    raise PermissionError("Access to notification denied")

                notification = self.notification_repo.mark_as_read(notification_id)
                if notification:
                    logger.info(f"Notification {notification_id} marked as read")
                    return NotificationResponse.from_orm(notification)
                return None

            raise TypeError("mark_as_read expects 1 or 2 arguments")
        except PermissionError:
            raise
        except Exception as e:
            logger.error(f"Error marking notification as read: {str(e)}")
            raise
    
    def mark_all_as_read(self, user_id: str) -> int:
        """Mark all notifications for user as read"""
        try:
            count = self.notification_repo.mark_all_as_read(user_id)
            logger.info(f"Marked {count} notifications as read for user {user_id}")
            return count
        except Exception as e:
            logger.error(f"Error marking all notifications as read: {str(e)}")
            raise
    
    def update_notification(self, user_id: str, notification_id: str, update_request: NotificationUpdateRequest) -> Optional[NotificationResponse]:
        """Update notification ensuring ownership"""
        notification = self.notification_repo.get_by_id(notification_id)
        if not notification:
            logger.warning(f"Notification {notification_id} not found")
            return None
        if str(notification.user_id) != str(user_id):
            raise PermissionError("Access to notification denied")

        update_data = update_request.dict(exclude_unset=True)
        notification = self.notification_repo.update(notification_id, update_data)
        logger.info(f"Notification {notification_id} updated")
        return NotificationResponse.from_orm(notification)
    
    def delete_notification(self, user_id: str, notification_id: str) -> bool:
        """Delete notification ensuring ownership"""
        notification = self.notification_repo.get_by_id(notification_id)
        if not notification:
            return False
        if str(notification.user_id) != str(user_id):
            raise PermissionError("Access to notification denied")

        result = self.notification_repo.delete(notification_id)
        if result:
            logger.info(f"Notification {notification_id} deleted")
        return result
    
    def send_bulk_notifications(self, user_ids: List[str], title: str, message: str, 
                                notification_type: str, link: str = None) -> int:
        """Send notifications to multiple users"""
        try:
            created_count = 0
            for user_id in user_ids:
                notification_data = {
                    'user_id': user_id,
                    'title': title,
                    'message': message,
                    'type': notification_type,
                    'link': link,
                    'read': False
                }
                self.notification_repo.create(notification_data)
                created_count += 1
            
            logger.info(f"Sent {created_count} bulk notifications")
            return created_count
        except Exception as e:
            logger.error(f"Error sending bulk notifications: {str(e)}")
            raise

    # ✅ NEW: Regional and Smart Notifications
    def notify_region_intervenants(self, signalement) -> int:
        """
        🔔 Send notifications to all intervenants in the same region
        
        ✅ OPTIMIZED: Uses indexed queries for fast lookups
        
        Process:
        1. Find intervenants by region + role + active status (uses indexes)
        2. Exclude reporter
        3. Create notification in DB for each intervenant
        4. Send async push notification
        
        Args:
            signalement: Signalement object with region, reporter_id, species, location, id
        
        Returns: Count of notifications successfully created
        """
        try:
            from ..models.user import User
            
            # Validate region exists
            if not signalement.region:
                logger.warning(f"⚠️ Signalement {signalement.id} has no region - skipping regional notifications")
                return 0
            
            # 📊 Query optimization: Use indexed fields (region, role, is_active)
            # SQLAlchemy will use index: (region) on users table
            intervenants = self.db.query(User).filter(
                User.region == signalement.region,           # Indexed filter
                User.role.in_(['benevole', 'association']),  # Index-friendly IN clause
                User.is_active == True,                       # Indexed filter
                User.id != signalement.reporter_id            # Exclude reporter (always checked)
            ).all()
            
            logger.info(f"📢 Found {len(intervenants)} intervenants in region '{signalement.region}' for signalement {signalement.id}")
            
            # Handle empty result
            if not intervenants:
                logger.info(f"ℹ️  No active intervenants in region '{signalement.region}' - no notifications sent")
                return 0
            
            # Prepare notification template (single template for all intervenants)
            # Use dynamic emojis based on animal species and priority
            animal_emoji = get_animal_emoji(signalement.species)
            priority_emoji = get_priority_emoji(signalement.priority or "normale")
            
            title = f"{priority_emoji} {animal_emoji} Signalement [{signalement.species.upper()}]"
            message = f"{signalement.species} signalé à {signalement.location}"
            
            # 📝 Batch process: Create notification for each intervenant
            created_count = 0
            failed_count = 0
            
            for intervenant in intervenants:
                try:
                    # Check if notification already exists (prevent duplicates)
                    existing = self.db.query(Notification).filter(
                        Notification.user_id == intervenant.id,
                        Notification.related_id == signalement.id,
                        Notification.type == 'signalement_new'
                    ).first()
                    
                    if existing:
                        logger.debug(f"⏭️  Notification already exists for intervenant {intervenant.id}")
                        continue
                    
                    # Create notification in DB
                    notification_data = {
                        'user_id': intervenant.id,
                        'type': 'signalement_new',
                        'title': title,
                        'message': message,
                        'related_id': signalement.id,
                        'read': False
                    }
                    self.notification_repo.create(notification_data)
                    created_count += 1
                    logger.debug(f"✅ Notification created for intervenant {intervenant.id}")
                    
                    # 📱 Send push notification (non-blocking, fire-and-forget)
                    self._send_push_notification_async(
                        user_id=intervenant.id,
                        title=title,
                        body=message,
                        data={
                            "signalement_id": signalement.id,
                            "event": "new_signalement",
                            "region": signalement.region
                        }
                    )
                    
                except Exception as e:
                    failed_count += 1
                    logger.error(f"❌ Failed to notify intervenant {intervenant.id}: {str(e)}", exc_info=True)
                    # Continue with next intervenant instead of failing completely
            
            # Log summary
            logger.info(
                f"✅ Regional notification complete: "
                f"region={signalement.region}, "
                f"signalement_id={signalement.id}, "
                f"created={created_count}, "
                f"failed={failed_count}, "
                f"total_intervenants={len(intervenants)}"
            )
            
            return created_count
            
        except Exception as e:
            logger.error(f"❌ Critical error in notify_region_intervenants: {str(e)}", exc_info=True)
            return 0
    
    def notify_assignment(self, signalement, event_type: str) -> int:
        """
        🔔 Notify reporter and assigned intervenant of status changes
        
        event_type: 'assigned', 'released', 'confirmed', 'resolved'
        Returns: Count of notifications created
        """
        try:
            from ..models.user import User
            
            logger.info(f"🔔 notify_assignment called: event_type={event_type}, signalement_id={signalement.id}, reporter_id={signalement.reporter_id}, assigned_to={signalement.assigned_to_id}")
            
            messages = {
                "assigned": {
                    "title": "✅ Votre signalement est pris en charge",
                    "message": f"Un intervenant prendra soin de {signalement.species}",
                    "type": "signalement_assigned"
                },
                "released": {
                    "title": "🔄 Signalement réouvert",
                    "message": f"L'intervenant n'a pas confirmé à temps.",
                    "type": "signalement_released"
                },
                "confirmed": {
                    "title": "👤 En cours de résolution",
                    "message": f"L'intervenant est sur place pour {signalement.species}",
                    "type": "signalement_confirmed"
                },
                "resolved": {
                    "title": "✨ Signalement résolu !",
                    "message": f"{signalement.species} a reçu de l'aide. Merci !",
                    "type": "signalement_resolved"
                },
            }
            
            event_msg = messages.get(event_type)
            if not event_msg:
                logger.warning(f"⚠️ Unknown event_type: {event_type}")
                return 0
            
            created_count = 0
            
            # Notify reporter
            try:
                if not signalement.reporter_id:
                    logger.error(f"❌ CRITICAL: Signalement {signalement.id} has no reporter_id! Reporter cannot be notified!")
                    logger.error(f"   Signalement details: {signalement.__dict__}")
                else:
                    notification_data = {
                        'user_id': signalement.reporter_id,
                        'type': event_msg["type"],
                        'title': event_msg["title"],
                        'message': event_msg["message"],
                        'related_id': signalement.id,
                        'read': False
                    }
                    self.notification_repo.create(notification_data)
                    created_count += 1
                    logger.info(f"✅ Internal notification created for reporter {signalement.reporter_id}: {event_msg['title']}")
                    
                    # 📱 Send push notification to reporter
                    self._send_push_notification_async(
                        user_id=signalement.reporter_id,
                        title=event_msg["title"],
                        body=event_msg["message"],
                        data={"signalement_id": signalement.id, "event": event_type}
                    )
                    logger.info(f"📱 Push notification sent to reporter {signalement.reporter_id}")
            except Exception as e:
                logger.error(f"❌ Failed to notify reporter: {str(e)}", exc_info=True)
            
            # Notify assigned intervenant (if applicable)
            if signalement.assigned_to_id:
                try:
                    # For "assigned" event, notify the intervenant of their assignment
                    if event_type == "assigned":
                        notification_data = {
                            'user_id': signalement.assigned_to_id,
                            'type': "signalement_you_assigned",
                            'title': "✅ Vous avez pris en charge un signalement",
                            'message': f"Vous êtes assigné à {signalement.species} à {signalement.location}",
                            'related_id': signalement.id,
                            'read': False
                        }
                        self.notification_repo.create(notification_data)
                        created_count += 1
                        logger.info(f"✅ Internal notification created for intervenant {signalement.assigned_to_id}: Vous avez pris en charge")
                        
                        # 📱 Send push notification to intervenant
                        self._send_push_notification_async(
                            user_id=signalement.assigned_to_id,
                            title="✅ Vous avez pris en charge un signalement",
                            body=f"Vous êtes assigné à {signalement.species} à {signalement.location}",
                            data={"signalement_id": signalement.id, "event": event_type}
                        )
                        logger.info(f"📱 Push notification sent to intervenant {signalement.assigned_to_id}")
                    # For other events, use the event message
                    elif event_type in ["released", "confirmed", "resolved"]:
                        notification_data = {
                            'user_id': signalement.assigned_to_id,
                            'type': event_msg["type"],
                            'title': event_msg["title"],
                            'message': f"⏰ {event_msg['message']}",
                            'related_id': signalement.id,
                            'read': False
                        }
                        self.notification_repo.create(notification_data)
                        created_count += 1
                        logger.info(f"✅ Internal notification created for intervenant {signalement.assigned_to_id}: {event_msg['title']}")
                        
                        # 📱 Send push notification to intervenant
                        self._send_push_notification_async(
                            user_id=signalement.assigned_to_id,
                            title=event_msg["title"],
                            body=f"⏰ {event_msg['message']}",
                            data={"signalement_id": signalement.id, "event": event_type}
                        )
                        logger.info(f"📱 Push notification sent to intervenant {signalement.assigned_to_id}")
                except Exception as e:
                    logger.error(f"❌ Failed to notify intervenant: {str(e)}", exc_info=True)
            
            logger.info(f"✅ Created {created_count} notification(s) for event '{event_type}'")
            return created_count
            
        except Exception as e:
            logger.error(f"❌ Error in notify_assignment: {str(e)}", exc_info=True)
            return 0
