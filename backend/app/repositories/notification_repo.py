"""Notification Repository - CRUD operations for notifications"""

from sqlalchemy.orm import Session
from sqlalchemy import func, update
from app.models.notification import Notification
from typing import Optional, List


class NotificationRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def get_by_id(self, notification_id: str) -> Optional[Notification]:
        """Get notification by ID"""
        return self.db.query(Notification).filter(Notification.id == notification_id).first()
    
    def get_all(self, skip: int = 0, limit: int = 100) -> List[Notification]:
        """Get all notifications with pagination, ordered by newest first"""
        return (
            self.db.query(Notification)
            .order_by(Notification.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
    
    def get_by_user(self, user_id: str, skip: int = 0, limit: int = 50) -> List[Notification]:
        """Get notifications for specific user, ordered by newest first"""
        return (
            self.db.query(Notification)
            .filter(Notification.user_id == user_id)
            .order_by(Notification.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
    
    def get_unread(self, user_id: str, skip: int = 0, limit: int = 50) -> List[Notification]:
        """Get unread notifications for user with pagination"""
        return (
            self.db.query(Notification)
            .filter(
                Notification.user_id == user_id,
                Notification.read == False
            )
            .order_by(Notification.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
    
    def get_unread_count(self, user_id: str) -> int:
        """Get count of unread notifications (optimized - uses COUNT, not len())"""
        return (
            self.db.query(func.count(Notification.id))
            .filter(
                Notification.user_id == user_id,
                Notification.read == False
            )
            .scalar() or 0
        )
    
    def get_by_type(self, notification_type: str) -> List[Notification]:
        """Get notifications by type"""
        return (
            self.db.query(Notification)
            .filter(Notification.type == notification_type)
            .order_by(Notification.created_at.desc())
            .all()
        )
    
    def create(self, notification_data: dict) -> Notification:
        """Create new notification"""
        import logging
        logger = logging.getLogger(__name__)
        
        logger.info(f"📝 Creating notification: user_id={notification_data.get('user_id')}, type={notification_data.get('type')}, title={notification_data.get('title')}")
        
        db_notification = Notification(**notification_data)
        self.db.add(db_notification)
        self.db.commit()
        self.db.refresh(db_notification)
        
        logger.info(f"✅ Notification created successfully: {db_notification.id}")
        return db_notification
    
    def update(self, notification_id: str, data: dict) -> Optional[Notification]:
        """Update notification"""
        notification = self.get_by_id(notification_id)
        if not notification:
            return None
        for key, value in data.items():
            if hasattr(notification, key) and key != 'id':
                setattr(notification, key, value)
        self.db.commit()
        self.db.refresh(notification)
        return notification
    
    def delete(self, notification_id: str) -> bool:
        """Delete notification"""
        notification = self.get_by_id(notification_id)
        if not notification:
            return False
        self.db.delete(notification)
        self.db.commit()
        return True
    
    def mark_as_read(self, notification_id: str) -> Optional[Notification]:
        """Mark notification as read"""
        return self.update(notification_id, {"read": True})
    
    def mark_all_as_read(self, user_id: str) -> int:
        """Mark all notifications for user as read (optimized - bulk UPDATE, not individual updates)"""
        # ✅ Use bulk update instead of loading all objects
        result = self.db.execute(
            update(Notification)
            .where(Notification.user_id == user_id)
            .where(Notification.read == False)
            .values(read=True)
        )
        self.db.commit()
        return result.rowcount or 0
