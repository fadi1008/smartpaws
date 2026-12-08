from sqlalchemy import Column, String, JSON
from sqlalchemy.orm import relationship
from .base import BaseModel

class Association(BaseModel):
    __tablename__ = "associations"
    
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    phone = Column(String(20))
    address = Column(String(500))
    city = Column(String(100))
    website = Column(String(500))
    description = Column(String(1000))
    
    # Préférences de recherche d'animaux pour l'association
    search_preferences = Column(JSON, default={})  # Contient: species, sizes, ages, breeds, etc.
    
    factures = relationship("Facture", back_populates="organization")
    users = relationship("User", back_populates="association")