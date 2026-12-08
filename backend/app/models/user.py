from sqlalchemy import Column, String, Boolean, ForeignKey, Enum, DateTime
from sqlalchemy.orm import relationship
from enum import Enum as PyEnum
from datetime import datetime
from .base import BaseModel

class UserRole(PyEnum):
    VISITOR = "visitor"
    BENEVOLE = "benevole"
    ASSOCIATION = "association"
    ADMIN = "admin"

class User(BaseModel):
    __tablename__ = "users"
    
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(20))
    
    # 📍 Localisation (location = adresse libre, region = gouvernorat pour filtrage notifications)
    location = Column(String(255))  # adresse libre / texte du reporter
    region = Column(String(100), index=True, nullable=True)  # gouvernorat (ex: "Nabeul", "Tunis") - index for quick intervenant lookup
    association_id = Column(String(36), ForeignKey("associations.id"), nullable=True, index=True)
    
    password_hash = Column(String(255), nullable=False)
    
    # 🔐 Sécurité: Role basé sur Enum (validation DB)
    # Using values_callable to tell SQLAlchemy to match enum values (lowercase) not names
    role = Column(Enum(UserRole, values_callable=lambda x: [e.value for e in x], native_enum=False), default=UserRole.BENEVOLE, nullable=False)
    
    avatar = Column(String(500))
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)  # ✅ NEW: Trusted user flag (benevoles verificados, associations validées)
    last_login = Column(DateTime, nullable=True)  # ✅ NEW: Track activity
    
    # Relationships - specify foreign_keys to resolve ambiguity
    signalements = relationship("Signalement", back_populates="reporter", foreign_keys="Signalement.reporter_id")
    adoptions = relationship("Adoption", back_populates="requester", foreign_keys="Adoption.requester_id")
    reclamations = relationship("Reclamation", back_populates="user", foreign_keys="Reclamation.user_id")
    notifications = relationship("Notification", back_populates="user")
    devices = relationship("Device", back_populates="user", cascade="all, delete-orphan")  # ✅ Push notification tokens
    association = relationship("Association", foreign_keys=[association_id])
    
    def get_role_value(self) -> str:
        """Get role as string value (for JSON serialization)"""
        if isinstance(self.role, str):
            return self.role
        return self.role.value


from .notification import Notification
from .device import Device