"""Photo Service - Handles photo uploads and management for animals and signalements"""

import os
import uuid
import logging
from pathlib import Path
from typing import Optional, List
from fastapi import UploadFile, HTTPException, status

logger = logging.getLogger(__name__)

# photo directories
PHOTOS_DIR = Path(__file__).parent.parent.parent / "uploads" / "photos"
ANIMAL_PHOTOS_DIR = PHOTOS_DIR / "animals"
SIGNALEMENT_PHOTOS_DIR = PHOTOS_DIR / "signalements"

# Ensure directories exist
for directory in [ANIMAL_PHOTOS_DIR, SIGNALEMENT_PHOTOS_DIR]:
    directory.mkdir(parents=True, exist_ok=True)

# Configuration
ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_MIMETYPES = {'image/jpeg', 'image/png', 'image/webp'}


class PhotoService:
    """Service for managing photos for animals and signalements"""
    
    @staticmethod
    def validate_photo(file: UploadFile) -> bool:
        """Validate photo file"""
        # Check mimetype
        if file.content_type not in ALLOWED_MIMETYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_MIMETYPES)}"
            )
        
        # Check size - approximate check (actual size checked after upload)
        if file.size and file.size > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File too large. Max size: {MAX_FILE_SIZE / (1024*1024):.0f} MB"
            )
        
        return True
    
    @staticmethod
    def save_animal_photo(file: UploadFile, animal_id: str) -> str:
        """Save animal photo and return endpoint URL"""
        try:
            PhotoService.validate_photo(file)
            
            # Generate unique filename
            file_ext = Path(file.filename).suffix.lower()
            filename = f"{animal_id}_{uuid.uuid4()}{file_ext}"
            filepath = ANIMAL_PHOTOS_DIR / filename
            
            # Read and save file
            contents = file.file.read()
            
            # Check actual file size
            if len(contents) > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"File too large. Max size: {MAX_FILE_SIZE / (1024*1024):.0f} MB"
                )
            
            with open(filepath, 'wb') as f:
                f.write(contents)
            
            logger.info(f"✅ Saved animal photo: {filename}")
            
            # Return API endpoint URL
            return f"/api/v1/animals/photos/{filename}"
        
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"❌ Error saving animal photo: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save photo"
            )
    
    @staticmethod
    def save_signalement_photo(file: UploadFile, signalement_id: str) -> str:
        """Save signalement photo and return endpoint URL"""
        try:
            PhotoService.validate_photo(file)
            
            # Generate unique filename
            file_ext = Path(file.filename).suffix.lower()
            filename = f"{signalement_id}_{uuid.uuid4()}{file_ext}"
            filepath = SIGNALEMENT_PHOTOS_DIR / filename
            
            # Read and save file
            contents = file.file.read()
            
            # Check actual file size
            if len(contents) > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"File too large. Max size: {MAX_FILE_SIZE / (1024*1024):.0f} MB"
                )
            
            with open(filepath, 'wb') as f:
                f.write(contents)
            
            logger.info(f"✅ Saved signalement photo: {filename}")
            
            # Return API endpoint URL
            return f"/api/v1/signalements/photos/{filename}"
        
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"❌ Error saving signalement photo: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save photo"
            )
    
    @staticmethod
    def delete_animal_photo(filename: str) -> bool:
        """Delete animal photo file"""
        try:
            # Sanitize filename to prevent directory traversal
            if "/" in filename or "\\" in filename or filename.startswith("."):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid filename"
                )
            
            filepath = ANIMAL_PHOTOS_DIR / filename
            
            if not filepath.exists():
                logger.warning(f"⚠️ Animal photo not found: {filename}")
                return False
            
            filepath.unlink()
            logger.info(f"✅ Deleted animal photo: {filename}")
            return True
        
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"❌ Error deleting animal photo: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to delete photo"
            )
    
    @staticmethod
    def delete_signalement_photo(filename: str) -> bool:
        """Delete signalement photo file"""
        try:
            # Sanitize filename to prevent directory traversal
            if "/" in filename or "\\" in filename or filename.startswith("."):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid filename"
                )
            
            filepath = SIGNALEMENT_PHOTOS_DIR / filename
            
            if not filepath.exists():
                logger.warning(f"⚠️ Signalement photo not found: {filename}")
                return False
            
            filepath.unlink()
            logger.info(f"✅ Deleted signalement photo: {filename}")
            return True
        
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"❌ Error deleting signalement photo: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to delete photo"
            )
    
    @staticmethod
    def get_animal_photo_path(filename: str) -> Optional[Path]:
        """Get full path to animal photo"""
        # Sanitize filename
        if "/" in filename or "\\" in filename or filename.startswith("."):
            return None
        
        filepath = ANIMAL_PHOTOS_DIR / filename
        if filepath.exists() and filepath.is_file():
            return filepath
        return None
    
    @staticmethod
    def get_signalement_photo_path(filename: str) -> Optional[Path]:
        """Get full path to signalement photo"""
        # Sanitize filename
        if "/" in filename or "\\" in filename or filename.startswith("."):
            return None
        
        filepath = SIGNALEMENT_PHOTOS_DIR / filename
        if filepath.exists() and filepath.is_file():
            return filepath
        return None
