"""Signalement Schemas - Request/Response models for signalements"""

from pydantic import BaseModel, Field, validator, root_validator
from typing import Optional, List
from datetime import datetime
from app.config.settings import settings


class SignalementCreateRequest(BaseModel):
    """Request model for creating a signalement"""
    species: str = Field(..., regex="^(Chat|Chien|Oiseau|Autre)$")
    description: str = Field(..., min_length=10, max_length=2000)
    # Accept either location (legacy) OR region + location_details (new)
    location: Optional[str] = Field(None, min_length=1)
    region: Optional[str] = Field(None, min_length=1)
    location_details: Optional[str] = Field(None, min_length=1)
    priority: str = Field(default="Normal", regex="^(Basse|Normale|Haute|Critique)$")
    images_urls: Optional[List[str]] = Field(default=[], description="List of image URLs only (NO base64)")
    
    @validator('images_urls')
    def validate_no_base64(cls, v):
        """Reject base64 images - use /signalements/{id}/images endpoint instead"""
        if not v:
            return v
        for url in v:
            if url.startswith('data:'):
                raise ValueError("Base64 images not allowed. Upload images via POST /signalements/{id}/images endpoint.")
        return v
    
    @root_validator
    def validate_location(cls, values):
        """Ensure either location OR (region + location_details) is provided"""
        location = values.get("location")
        region = values.get("region")
        location_details = values.get("location_details")
        
        # If location not provided, combine region + location_details
        if not location:
            if region and location_details:
                values["location"] = f"{region}, {location_details}"
            elif region:
                values["location"] = region
            elif location_details:
                values["location"] = location_details
            else:
                raise ValueError("location is required OR (region + location_details)")
        
        return values


class SignalementUpdateRequest(BaseModel):
    """Request model for updating a signalement"""
    species: Optional[str] = Field(None, regex="^(Chat|Chien|Oiseau|Autre)$")
    description: Optional[str] = Field(None, min_length=10, max_length=2000)
    location: Optional[str] = None
    region: Optional[str] = Field(None, description="Region (will be combined with location_details)")
    location_details: Optional[str] = Field(None, description="Location details (will be combined with region)")
    priority: Optional[str] = Field(None, regex="^(Basse|Normale|Haute|Critique)$")
    status: Optional[str] = Field(None, regex="^(EN_ATTENTE|ASSIGNE|EN_COURS|RESOLU)$")  # ✅ UPDATED: New status workflow
    assigned_to_id: Optional[str] = None
    images_urls: Optional[List[str]] = Field(default=None, description="List of image URLs only (NO base64). To add images, use POST /signalements/{id}/images")
    
    @validator('images_urls')
    def validate_no_base64(cls, v):
        """Reject base64 images - use /signalements/{id}/images endpoint instead"""
        if not v:
            return v
        for url in v:
            if url.startswith('data:'):
                raise ValueError("Base64 images not allowed. Upload images via POST /signalements/{id}/images endpoint.")
        return v
    
    @root_validator
    def validate_location(cls, values):
        """Combine region + location_details into location if provided"""
        location = values.get("location")
        region = values.get("region")
        location_details = values.get("location_details")
        
        # If location not provided, combine region + location_details
        if not location:
            if region and location_details:
                values["location"] = f"{region}, {location_details}"
            elif region:
                values["location"] = region
            elif location_details:
                values["location"] = location_details
            # Note: location is optional for updates, so no error if all are empty
        
        return values


class SignalementListItemResponse(BaseModel):
    """Lightweight response for signalement list (excludes images for performance)"""
    id: str
    species: str
    description: str
    location: str
    region: Optional[str] = Field(default=None, description="Region (extracted from location)")
    location_details: Optional[str] = Field(default=None, description="Location details (extracted from location)")
    status: str
    priority: str
    reporter_id: str
    assigned_to_id: Optional[str]
    images_count: int = Field(default=0, description="Number of images attached")
    created_at: datetime
    updated_at: datetime
    created_by: Optional[str] = Field(default=None, description="Alias for reporter_id (set by ORM property)")
    
    @root_validator(pre=False)
    def parse_location(cls, values):
        """Parse location field to extract region and location_details"""
        location = values.get("location", "")
        
        # Format: "Nabeul, bnikalled" → region = "Nabeul", location_details = "bnikalled"
        if location and "," in location:
            parts = location.split(",", 1)
            values["region"] = parts[0].strip()
            values["location_details"] = parts[1].strip()
        elif location:
            # No comma, treat entire location as region
            values["region"] = location.strip()
            values["location_details"] = ""
        else:
            values["region"] = ""
            values["location_details"] = ""
        
        return values
    
    class Config:
        orm_mode = True


class SignalementResponse(BaseModel):
    """Response model for signalement"""
    id: str
    species: str
    description: str
    location: str
    region: Optional[str] = Field(default=None, description="Region (extracted from location)")
    location_details: Optional[str] = Field(default=None, description="Location details (extracted from location)")
    status: str
    priority: str
    reporter_id: str
    assigned_to_id: Optional[str]
    images_urls: Optional[List[str]] = Field(default=[], description="List of image URLs (base64 data filtered out)")
    confirmed_at: Optional[datetime] = Field(default=None, description="When intervenant confirmed their presence")  # ✅ NEW
    created_at: datetime
    updated_at: datetime
    created_by: Optional[str] = Field(default=None, description="Alias for reporter_id (set by ORM property)")
    
    @root_validator(pre=False)
    def parse_location(cls, values):
        """Parse location field to extract region and location_details"""
        location = values.get("location", "")
        
        # Format: "Nabeul, bnikalled" → region = "Nabeul", location_details = "bnikalled"
        if location and "," in location:
            parts = location.split(",", 1)
            values["region"] = parts[0].strip()
            values["location_details"] = parts[1].strip()
        elif location:
            # No comma, treat entire location as region
            values["region"] = location.strip()
            values["location_details"] = ""
        else:
            values["region"] = ""
            values["location_details"] = ""
        
        return values
    
    @validator('images_urls', pre=False)
    def build_absolute_image_urls(cls, v):
        """
        ✅ CRITICAL FIX: Build absolute image URLs instead of relative URLs
        
        Problem:
        - Backend returns relative URLs like "/uploads/signalements/img.jpg"
        - Client (Expo on :8081) resolves relative URLs to localhost:8081
        - Images fail to load because they're on :8000
        
        Solution:
        - Convert all relative URLs to absolute URLs
        - /uploads/signalements/img.jpg → http://localhost:8000/uploads/signalements/img.jpg
        - This ensures images load from correct backend origin
        """
        if not v:
            return v
        
        result = []
        backend_url = settings.BACKEND_BASE_URL.rstrip('/')
        
        for url in v:
            if not url:
                continue
            
            # Skip base64 data URLs
            if url.startswith('data:'):
                continue
            
            # ✅ Convert relative URLs to absolute
            if url.startswith('/uploads/'):
                # Relative URL: /uploads/... → http://localhost:8000/uploads/...
                url = f"{backend_url}{url}"
            elif not url.startswith('http://') and not url.startswith('https://'):
                # Missing scheme: uploads/... → http://localhost:8000/uploads/...
                url = f"{backend_url}/{url}" if not url.startswith('/') else f"{backend_url}{url}"
            
            result.append(url)
        
        return result
    
    class Config:
        orm_mode = True


class SignalementDetailResponse(SignalementResponse):
    """Detailed response for signalement with additional info"""
    assignment_date: Optional[datetime] = None
    completion_date: Optional[datetime] = None
    notes: Optional[str] = None


class SignalementListResponse(BaseModel):
    """Response model for signalement list"""
    total: int
    items: List[SignalementResponse]


class SignalementLiteListResponse(BaseModel):
    """Response model for signalement list (lightweight - without images)"""
    total: int
    items: List[SignalementListItemResponse]
