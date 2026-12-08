from sqlalchemy import Column, String
from .base import BaseModel


class Veterinaire(BaseModel):
    __tablename__ = "veterinaires"

    name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=True)
    phone = Column(String(20), nullable=False)
    address = Column(String(500), nullable=True)
    city = Column(String(100), nullable=False, index=True)
    specialties = Column(String(500), nullable=True)
    availability = Column(String(500), nullable=True)
    website = Column(String(500), nullable=True)

