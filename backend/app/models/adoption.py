from sqlalchemy import Column, String, ForeignKey
from sqlalchemy.orm import relationship, synonym
from .base import BaseModel

class Adoption(BaseModel):
    __tablename__ = "adoptions"
    
    animal_id = Column(String(36), ForeignKey("animals.id"), nullable=False)
    animal = relationship("Animal", back_populates="adoptions")
    
    requester_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    requester = relationship("User", back_populates="adoptions")
    
    status = Column(String(50), default="En attente")
    notes = Column(String(1000))
    
    # Create synonym so both user_id and requester_id work
    user_id = synonym("requester_id")
    
    @property
    def created_by(self):
        """Alias for requester_id to support ownership checks"""
        return self.requester_id