from sqlalchemy import Column, String, ForeignKey, Text, JSON, DateTime
from sqlalchemy.orm import relationship
from .base import BaseModel

class Signalement(BaseModel):
    __tablename__ = "signalements"
    
    species = Column(String(100), nullable=False)
    description = Column(Text)
    location = Column(String(255), nullable=False)
    region = Column(String(255), nullable=True)  # ✅ Region extracted from location
    status = Column(String(50), default="EN_ATTENTE")  # ✅ UPDATED: EN_ATTENTE → ASSIGNE → EN_COURS → RESOLU
    priority = Column(String(20), default="Normale")
    
    # Images pour le signalement (liste de URLs ou base64)
    images_urls = Column(JSON, default=[], nullable=True)  # Liste des images
    confirmed_at = Column(DateTime, nullable=True)  # When intervenant confirmed their presence
    
    reporter_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    reporter = relationship("User", back_populates="signalements", foreign_keys=[reporter_id])
    
    assigned_to_id = Column(String(36), ForeignKey("users.id"))
    assigned_to = relationship("User", foreign_keys=[assigned_to_id])
    
    @property
    def created_by(self):
        """Alias for reporter_id to support ownership checks"""
        return self.reporter_id
    
    @property
    def images_count(self) -> int:
        """Count of attached images"""
        if not self.images_urls or not isinstance(self.images_urls, list):
            return 0
        return len(self.images_urls)