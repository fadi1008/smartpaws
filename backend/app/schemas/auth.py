from pydantic import BaseModel, EmailStr, validator
from typing import Optional, List
from .user import UserResponse

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    """Token response after login/signup"""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: Optional[UserResponse] = None  # Include full user with permissions
    
    class Config:
        orm_mode = True

class RefreshTokenRequest(BaseModel):
    """Refresh token request"""
    refresh_token: str

class TokenInfo(BaseModel):
    """Token info (for verification endpoints)"""
    token_type: str
    user_id: str
    role: str
    permissions: List[str]
    exp: int
    
    @validator('role', pre=True)
    def convert_role_to_string(cls, v):
        """Convert UserRole enum to its value string"""
        if hasattr(v, 'value'):
            return v.value
        return v
