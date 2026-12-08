"""Device Schemas - Request/Response models for push notification devices"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class DeviceRegisterRequest(BaseModel):
    """Request model for registering a device push token"""
    push_token: str = Field(..., min_length=10, description="Expo/Firebase push token")
    device_name: Optional[str] = Field(None, max_length=255, description="Device name (e.g., iPhone 13)")
    device_os: Optional[str] = Field(None, regex="^(ios|android)$", description="Operating system")
    app_version: Optional[str] = Field(None, max_length=50, description="App version")


class DeviceUpdateRequest(BaseModel):
    """Request model for updating device info"""
    device_name: Optional[str] = Field(None, max_length=255)
    is_active: Optional[bool] = None


class DeviceResponse(BaseModel):
    """Response model for device"""
    id: str
    user_id: str
    device_name: Optional[str]
    device_os: Optional[str]
    app_version: Optional[str]
    is_active: bool
    last_notification_sent_at: Optional[datetime]
    last_device_check_at: datetime
    created_at: datetime
    
    class Config:
        orm_mode = True


class DeviceListResponse(BaseModel):
    """Response model for device list"""
    total: int
    items: list[DeviceResponse]


class DeviceCheckRequest(BaseModel):
    """Request model to check if device can receive notifications"""
    push_token: str = Field(..., description="Device push token")
