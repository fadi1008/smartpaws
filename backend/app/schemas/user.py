from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional, List
from datetime import datetime

class UserCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(..., min_length=8)
    phone: Optional[str] = None
    location: Optional[str] = None
    region: Optional[str] = None  # ✅ NEW: Region for intervenant notifications
    
    @validator('password')
    def validate_password(cls, v):
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain digit')
        if not any(char.isupper() for char in v):
            raise ValueError('Password must contain uppercase')
        return v
    
    @validator('region')
    def validate_region(cls, v):
        """Region is required at signup (all users are created as benevole)."""
        if not v:
            raise ValueError('Region is required')
        return v

class UserResponse(BaseModel):
    """User response with full info including permissions"""
    id: str
    name: str
    email: str
    phone: Optional[str]
    location: Optional[str]
    region: Optional[str]  # ✅ NEW
    association_id: Optional[str] = None
    role: str
    avatar: Optional[str]
    is_active: bool
    is_verified: bool  # ✅ NEW: Trust flag
    last_login: Optional[datetime]  # ✅ NEW: Activity tracking
    permissions: List[str] = []  # Permissions list
    created_at: datetime
    updated_at: datetime
    
    @validator('role', pre=True)
    def convert_role_to_string(cls, v):
        """Convert UserRole enum to its value string"""
        if hasattr(v, 'value'):
            return v.value
        return v
    
    class Config:
        orm_mode = True

class UserProfileResponse(BaseModel):
    """Complete user profile with permissions and metadata"""
    id: str
    name: str
    email: str
    phone: Optional[str]
    location: Optional[str]
    region: Optional[str]  # ✅ NEW
    association_id: Optional[str] = None
    role: str
    avatar: Optional[str]
    is_active: bool
    is_verified: bool  # ✅ NEW
    permissions: List[str]  # Permissions list
    created_at: datetime
    updated_at: datetime
    last_login: Optional[datetime]  # ✅ NEW
    
    @validator('role', pre=True)
    def convert_role_to_string(cls, v):
        """Convert UserRole enum to its value string"""
        if hasattr(v, 'value'):
            return v.value
        return v
    
    # Métadata utile pour le frontend
    role_display: str  # "Administrateur", "Bénévole", etc.
    permission_count: int
    
    class Config:
        orm_mode = True

class UserUpdateRequest(BaseModel):
    """User update request (profile update)"""
    name: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    region: Optional[str] = None  # ✅ NEW: Can update region
    avatar: Optional[str] = None
