"""Animal Schemas - Request/Response models for animal operations"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime


class AnimalCreateRequest(BaseModel):
    """Request model for creating an animal"""
    name: str = Field(..., min_length=1, max_length=100)
    species: str = Field(..., min_length=1)
    age: str = Field(..., min_length=1)
    sex: str = Field(..., regex="^(Male|Female)$")
    size: str = Field(..., regex="^(Petit|Moyen|Grand)$")
    description: Optional[str] = Field(None, max_length=1000)
    location: str = Field(..., min_length=1)
    city: Optional[str] = None
    breed: Optional[str] = None
    behavior: Optional[str] = None
    health_status: Optional[str] = None
    vaccinated: bool = False
    sterilized: bool = False
    image_url: Optional[str] = None
    photos_urls: Optional[List[str]] = Field(default=[], description="List of photo endpoint URLs")
    creator_id: Optional[str] = None  # User who created the animal
    
    @validator('species')
    def validate_species(cls, v):
        allowed_species = ['Chat', 'Chien', 'Oiseau', 'Lapin', 'Hamster', 'Autre']
        if v not in allowed_species:
            raise ValueError(f'Species must be one of {allowed_species}')
        return v


class AnimalUpdateRequest(BaseModel):
    """Request model for updating an animal"""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    age: Optional[str] = None
    sex: Optional[str] = Field(None, regex="^(Male|Female)$")
    size: Optional[str] = Field(None, regex="^(Petit|Moyen|Grand)$")
    description: Optional[str] = Field(None, max_length=1000)
    location: Optional[str] = None
    city: Optional[str] = None
    breed: Optional[str] = None
    behavior: Optional[str] = None
    health_status: Optional[str] = None
    vaccinated: Optional[bool] = None
    sterilized: Optional[bool] = None
    image_url: Optional[str] = None
    photos_urls: Optional[List[str]] = None
    status: Optional[str] = Field(None, regex="^(Disponible|Adopté|En traitement)$")


class AnimalResponse(BaseModel):
    """Response model for animal"""
    id: str
    name: str
    species: str
    age: str
    sex: str
    size: str
    description: Optional[str]
    location: str
    city: Optional[str]
    breed: Optional[str]
    behavior: Optional[str]
    health_status: Optional[str]
    status: str
    vaccinated: bool
    sterilized: bool
    image_url: Optional[str]
    photos_urls: Optional[List[str]] = Field(default=[], description="List of photo endpoint URLs")
    creator_id: Optional[str]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        orm_mode = True


class AnimalListResponse(BaseModel):
    """Response model for animal list"""
    total: int
    items: List[AnimalResponse]


class AnimalSearchRequest(BaseModel):
    """Request model for advanced animal search"""
    name: Optional[str] = None
    species: Optional[str] = None
    city: Optional[str] = None
    location: Optional[str] = None
    breed: Optional[str] = None
    size: Optional[str] = None
    age: Optional[str] = None
    behavior: Optional[str] = None
    status: Optional[str] = None
    vaccinated: Optional[bool] = None
    sterilized: Optional[bool] = None
    skip: int = 0
    limit: int = 100
