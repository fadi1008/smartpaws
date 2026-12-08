"""Signalement Photos Endpoints - Upload, serve, and delete signalement photos"""

from fastapi import APIRouter, UploadFile, File, HTTPException, status, Depends
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user
from ....services.photo_service import PhotoService
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/photos", tags=["signalement-photos"])


@router.post("/", status_code=status.HTTP_201_CREATED)
async def upload_signalement_photo(
    signalement_id: str,
    file: UploadFile = File(...),
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Upload a photo for a signalement
    
    Returns: {"photo_url": "/api/v1/signalements/photos/{filename}"}
    """
    try:
        # Save photo and get endpoint URL
        photo_url = PhotoService.save_signalement_photo(file, signalement_id)
        
        return {
            "success": True,
            "photo_url": photo_url,
            "message": "Photo uploaded successfully"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error uploading signalement photo: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to upload photo"
        )


@router.get("/{filename}")
async def get_signalement_photo(filename: str):
    """
    Retrieve a signalement photo by filename
    
    Returns: Image file with appropriate content-type and CORS headers
    """
    try:
        filepath = PhotoService.get_signalement_photo_path(filename)
        
        if not filepath:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Photo not found"
            )
        
        # Determine media type
        suffix = filepath.suffix.lower()
        media_type_map = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.webp': 'image/webp'
        }
        media_type = media_type_map.get(suffix, 'image/jpeg')
        
        return FileResponse(
            filepath,
            media_type=media_type,
            headers={
                "Cache-Control": "public, max-age=86400",  # 24 hours
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET",
            }
        )
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving signalement photo: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve photo"
        )


@router.delete("/{filename}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_signalement_photo(
    filename: str,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a signalement photo"""
    try:
        success = PhotoService.delete_signalement_photo(filename)
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Photo not found"
            )
        
        logger.info(f"Signalement photo deleted: {filename} by user {current_user.id}")
        return None
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting signalement photo: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete photo"
        )
