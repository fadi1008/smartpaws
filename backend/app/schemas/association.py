from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class BecomeAssociationRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: str = Field(..., min_length=6, max_length=20)
    address: str = Field(..., min_length=3, max_length=500)
    region: str = Field(..., min_length=2, max_length=100)
    website: Optional[str] = Field(default=None, max_length=500)
    description: str = Field(..., min_length=10, max_length=1000)


class AssociationResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    website: Optional[str] = None
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        orm_mode = True
