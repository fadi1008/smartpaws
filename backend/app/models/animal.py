from sqlalchemy import Column, String, Integer, ForeignKey, Boolean, JSON, Text
from sqlalchemy.orm import relationship
from .base import BaseModel

class Animal(BaseModel):
    __tablename__ = "animals"
    
    name = Column(String(255), nullable=False)
    species = Column(String(100), nullable=False)
    age = Column(String(100))
    sex = Column(String(20))
    size = Column(String(50))
    description = Column(String(1000))
    location = Column(String(255))
    city = Column(String(100))  # Pour filtrer par ville/localisation
    status = Column(String(50), default="Disponible")
    image_url = Column(Text, nullable=True)  # Keep for backward compatibility (legacy base64)
    photos_urls = Column(JSON, default=[])  # ✅ New: List of photo URLs like ["/api/v1/animals/photos/uuid.jpg"]
    vaccinated = Column(Boolean, default=False)
    sterilized = Column(Boolean, default=False)
    
    # Préférences et caractéristiques de l'animal
    breed = Column(String(255))  # Race
    behavior = Column(String(1000))  # Comportement
    health_status = Column(String(1000))  # État de santé
    
    # Creator user (who added the animal)
    creator_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    creator = relationship("User", foreign_keys=[creator_id])
    
    adoptions = relationship("Adoption", back_populates="animal")