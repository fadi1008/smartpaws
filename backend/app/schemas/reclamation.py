"""Reclamation Schemas - Request/Response models for reclamations"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime


class ReclamationCreateRequest(BaseModel):
    """Request model for creating a reclamation"""
    user_id: str = Field(..., min_length=1)
    subject: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=10, max_length=2000)
    category: str = Field(..., regex="^(Service|Animal|Facture|Autre)$")
    priority: str = Field(default="Normale", regex="^(Basse|Normale|Haute)$")


class ReclamationRespondRequest(BaseModel):
    """Request model for responding to a reclamation"""
    response: str = Field(..., min_length=10, max_length=1000)
    resolution: Optional[str] = Field(None, max_length=500)


class ReclamationUpdateRequest(BaseModel):
    """Request model for updating a reclamation"""
    subject: Optional[str] = Field(None, min_length=3, max_length=200)
    description: Optional[str] = Field(None, min_length=10, max_length=2000)
    category: Optional[str] = Field(None, regex="^(Service|Animal|Facture|Autre)$")
    priority: Optional[str] = Field(None, regex="^(Basse|Normale|Haute)$")
    status: Optional[str] = Field(None, regex="^(En attente|En cours|Résolue|Fermée)$")


class ReclamationResponse(BaseModel):
    """Response model for reclamation"""
    id: str
    user_id: str
    subject: str
    description: str
    category: str
    priority: str
    status: str
    response: Optional[str]
    resolution: Optional[str]
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime]
    
    class Config:
        orm_mode = True


class ReclamationDetailResponse(ReclamationResponse):
    """Detailed response for reclamation with user info"""
    user_email: Optional[str] = None
    user_name: Optional[str] = None
    responded_by: Optional[str] = None
    response_time_hours: Optional[float] = None


class ReclamationListResponse(BaseModel):
    """Response model for reclamation list"""
    total: int
    items: List[ReclamationResponse]
    pending_count: int
    resolved_count: int
    high_priority_count: int
