"""Adoption Schemas - Request/Response models for adoptions"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime


class AdoptionCreateRequest(BaseModel):
    """Request model for creating an adoption"""
    animal_id: str = Field(..., min_length=1)
    notes: Optional[str] = Field(None, max_length=1000)
    
    @validator('animal_id')
    def validate_ids(cls, v):
        if not v.strip():
            raise ValueError('ID cannot be empty')
        return v


class AdoptionApproveRequest(BaseModel):
    """Request model for approving an adoption"""
    notes: Optional[str] = Field(None, max_length=500)


class AdoptionRejectRequest(BaseModel):
    """Request model for rejecting an adoption"""
    reason: str = Field(..., min_length=10, max_length=500)


class AdoptionUpdateRequest(BaseModel):
    """Request model for updating an adoption"""
    notes: Optional[str] = Field(None, max_length=1000)
    status: Optional[str] = Field(None, regex="^(En attente|Approuvée|Rejetée|Finalisée)$")


class AdoptionResponse(BaseModel):
    """Response model for adoption"""
    id: str
    animal_id: str
    requester_id: str
    status: str
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        orm_mode = True


class AdoptionDetailResponse(AdoptionResponse):
    """Detailed response for adoption with user and animal info"""
    user_email: Optional[str] = None
    animal_name: Optional[str] = None
    animal_species: Optional[str] = None


class AdoptionListResponse(BaseModel):
    """Response model for adoption list"""
    total: int
    items: List[AdoptionResponse]
    pending_count: int
    approved_count: int
