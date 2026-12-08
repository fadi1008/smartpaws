"""Device Endpoints - API routes for push notification device management"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
import logging

from ....core.dependencies import get_db, get_current_user
from ....schemas.device import (
    DeviceRegisterRequest,
    DeviceResponse,
    DeviceListResponse,
    DeviceUpdateRequest
)
from ....repositories.device_repo import DeviceRepository
from ....models.user import User

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/devices", tags=["devices"])


@router.post("/register", response_model=DeviceResponse)
async def register_device(
    request: DeviceRegisterRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Register a mobile device for push notifications
    
    This endpoint:
    - Stores the device push token
    - Associates it with the current user
    - Enables push notification delivery to this device
    
    Can be called multiple times with the same token to update device info.
    """
    
    try:
        # Validate push token format
        if not request.push_token or len(request.push_token) < 10:
            raise HTTPException(
                status_code=400,
                detail="Invalid push token format"
            )
        
        repo = DeviceRepository(db)
        
        # Create or update device
        device = repo.create(
            user_id=current_user.id,
            push_token=request.push_token,
            device_name=request.device_name,
            device_os=request.device_os,
            app_version=request.app_version
        )
        
        logger.info(f"✅ Device registered: user={current_user.id}, os={request.device_os}, token={request.push_token[:30]}...")
        
        return DeviceResponse.from_orm(device)
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error registering device: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to register device"
        )


@router.get("", response_model=DeviceListResponse)
async def list_devices(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all active devices for current user"""
    
    try:
        repo = DeviceRepository(db)
        devices = repo.get_by_user(current_user.id, active_only=True)
        
        return DeviceListResponse(
            total=len(devices),
            items=[DeviceResponse.from_orm(d) for d in devices]
        )
    
    except Exception as e:
        logger.error(f"❌ Error listing devices: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve devices"
        )


@router.get("/{device_id}", response_model=DeviceResponse)
async def get_device(
    device_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get specific device details (must be owner)"""
    
    try:
        repo = DeviceRepository(db)
        device = repo.get_by_id(device_id)
        
        if not device:
            raise HTTPException(
                status_code=404,
                detail="Device not found"
            )
        
        # Only allow viewing own devices
        if device.user_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="Not authorized to view this device"
            )
        
        return DeviceResponse.from_orm(device)
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error getting device: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve device"
        )


@router.put("/{device_id}", response_model=DeviceResponse)
async def update_device(
    device_id: str,
    request: DeviceUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update device information (must be owner)"""
    
    try:
        repo = DeviceRepository(db)
        device = repo.get_by_id(device_id)
        
        if not device:
            raise HTTPException(
                status_code=404,
                detail="Device not found"
            )
        
        # Only allow updating own devices
        if device.user_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="Not authorized to update this device"
            )
        
        # Update fields
        if request.device_name is not None:
            device.device_name = request.device_name
        if request.is_active is not None:
            device.is_active = request.is_active
        
        db.commit()
        db.refresh(device)
        
        logger.info(f"✅ Device updated: {device_id}")
        
        return DeviceResponse.from_orm(device)
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error updating device: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to update device"
        )


@router.delete("/{device_id}", status_code=204)
async def delete_device(
    device_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Remove a device (disable push notifications for this device)"""
    
    try:
        repo = DeviceRepository(db)
        device = repo.get_by_id(device_id)
        
        if not device:
            raise HTTPException(
                status_code=404,
                detail="Device not found"
            )
        
        # Only allow deleting own devices
        if device.user_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="Not authorized to delete this device"
            )
        
        repo.delete(device_id)
        
        logger.info(f"✅ Device deleted: {device_id}")
        
        return None
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error deleting device: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to delete device"
        )


@router.post("/{device_id}/deactivate", response_model=DeviceResponse)
async def deactivate_device(
    device_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Deactivate a device (invalid token, uninstall, etc)"""
    
    try:
        repo = DeviceRepository(db)
        device = repo.get_by_id(device_id)
        
        if not device:
            raise HTTPException(
                status_code=404,
                detail="Device not found"
            )
        
        # Only allow deactivating own devices
        if device.user_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="Not authorized to deactivate this device"
            )
        
        repo.deactivate(device_id)
        device.is_active = False
        
        logger.info(f"✅ Device deactivated: {device_id}")
        
        return DeviceResponse.from_orm(device)
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error deactivating device: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to deactivate device"
        )
