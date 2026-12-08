from sqlalchemy import Column, String, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from .base import BaseModel


class Device(BaseModel):
    """
    📱 Stores device push tokens for mobile notifications
    One user can have multiple devices (phone, tablet, etc)
    """
    __tablename__ = "devices"
    
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    
    # Device token from Expo / Firebase
    push_token = Column(String(500), unique=True, nullable=False, index=True)
    
    # Device info for analytics/debugging
    device_name = Column(String(255), nullable=True)  # e.g., "iPhone 13 Pro"
    device_os = Column(String(50), nullable=True)  # "ios" or "android"
    app_version = Column(String(50), nullable=True)  # e.g., "1.0.0"
    
    # Notification preferences
    is_active = Column(Boolean, default=True)  # Can disable notifications for specific device
    
    # Tracking
    last_notification_sent_at = Column(DateTime, nullable=True)
    last_device_check_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="devices")
    
    def __repr__(self):
        return f"<Device user_id={self.user_id} os={self.device_os}>"
