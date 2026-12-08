"""Notification Schemas - Request/Response models for notifications"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


class NotificationCreateRequest(BaseModel):
    """Request model for creating a notification"""
    user_id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=5, max_length=200)
    message: str = Field(..., min_length=10, max_length=1000)
    type: str = Field(..., regex="^(Info|Warning|Alert|Success)$")
    link: Optional[str] = None


class NotificationUpdateRequest(BaseModel):
    """Request model for updating a notification"""
    read: Optional[bool] = None
    title: Optional[str] = Field(None, min_length=5, max_length=200)
    message: Optional[str] = Field(None, min_length=10, max_length=1000)


class NotificationResponse(BaseModel):
    """Response model for notification"""
    id: str
    user_id: str
    title: str
    message: str
    type: str
    read: bool
    link: Optional[str]
    created_at: datetime
    read_at: Optional[datetime]
    
    class Config:
        orm_mode = True


class NotificationListResponse(BaseModel):
    """Response model for notification list"""
    total: int
    unread_count: int
    items: List[NotificationResponse]


class BulkNotificationRequest(BaseModel):
    """Request model for sending bulk notifications"""
    user_ids: List[str] = Field(..., min_items=1)
    title: str = Field(..., min_length=5, max_length=200)
    message: str = Field(..., min_length=10, max_length=1000)
    type: str = Field(..., regex="^(Info|Warning|Alert|Success)$")
    link: Optional[str] = None


class BulkNotificationResponse(BaseModel):
    """Response model for bulk notification operation"""
    success: bool
    sent_count: int
    failed_count: int
    message: str
