"""Device Repository - CRUD operations for push notification devices"""

from sqlalchemy.orm import Session
from sqlalchemy import update
from ..models.device import Device
from typing import Optional, List
from datetime import datetime


class DeviceRepository:
    def __init__(self, db: Session):
        self.db = db
    
    def create(self, user_id: str, push_token: str, device_name: Optional[str] = None, 
               device_os: Optional[str] = None, app_version: Optional[str] = None) -> Device:
        """Create or update a device push token"""
        # Check if token already exists for this user
        existing = self.get_by_token(push_token)
        if existing:
            # Update existing device
            existing.user_id = user_id
            existing.device_name = device_name
            existing.device_os = device_os
            existing.app_version = app_version
            existing.is_active = True
            existing.last_device_check_at = datetime.utcnow()
            self.db.commit()
            return existing
        
        # Create new device
        device = Device(
            user_id=user_id,
            push_token=push_token,
            device_name=device_name,
            device_os=device_os,
            app_version=app_version,
            is_active=True
        )
        self.db.add(device)
        self.db.commit()
        self.db.refresh(device)
        return device
    
    def get_by_id(self, device_id: str) -> Optional[Device]:
        """Get device by ID"""
        return self.db.query(Device).filter(Device.id == device_id).first()
    
    def get_by_token(self, push_token: str) -> Optional[Device]:
        """Get device by push token"""
        return self.db.query(Device).filter(Device.push_token == push_token).first()
    
    def get_by_user(self, user_id: str, active_only: bool = True) -> List[Device]:
        """Get all devices for a user"""
        query = self.db.query(Device).filter(Device.user_id == user_id)
        if active_only:
            query = query.filter(Device.is_active == True)
        return query.all()
    
    def get_all_active(self) -> List[Device]:
        """Get all active devices across all users"""
        return self.db.query(Device).filter(Device.is_active == True).all()
    
    def update_last_notification_sent(self, device_id: str) -> None:
        """Update last_notification_sent_at timestamp"""
        self.db.execute(
            update(Device)
            .where(Device.id == device_id)
            .values(last_notification_sent_at=datetime.utcnow())
        )
        self.db.commit()
    
    def update_last_device_check(self, device_id: str) -> None:
        """Update last_device_check_at timestamp"""
        self.db.execute(
            update(Device)
            .where(Device.id == device_id)
            .values(last_device_check_at=datetime.utcnow())
        )
        self.db.commit()
    
    def deactivate(self, device_id: str) -> None:
        """Deactivate a device (invalid token, etc)"""
        self.db.execute(
            update(Device)
            .where(Device.id == device_id)
            .values(is_active=False)
        )
        self.db.commit()
    
    def delete(self, device_id: str) -> None:
        """Delete a device"""
        device = self.get_by_id(device_id)
        if device:
            self.db.delete(device)
            self.db.commit()
    
    def delete_by_token(self, push_token: str) -> None:
        """Delete device by token"""
        device = self.get_by_token(push_token)
        if device:
            self.db.delete(device)
            self.db.commit()
