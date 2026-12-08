from sqlalchemy import Column, String, Text, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from .base import BaseModel

class Reclamation(BaseModel):
    __tablename__ = "reclamations"
    
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    subject = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(50), nullable=False)  # Service, Animal, Facture, Autre
    priority = Column(String(50), default="Normale")  # Basse, Normale, Haute
    status = Column(String(50), default="En attente")  # En attente, En cours, Résolue, Fermée
    response = Column(Text)
    resolution = Column(Text)
    resolved_at = Column(DateTime, nullable=True)
    
    user = relationship("User", back_populates="reclamations")
    
    @property
    def created_by(self):
        """Alias for user_id to support ownership checks"""
        return self.user_id