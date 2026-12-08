from sqlalchemy import Column, String, ForeignKey, DateTime, Numeric
from sqlalchemy.orm import relationship
from datetime import datetime
from .base import BaseModel
from .contribution import Contribution

class Facture(BaseModel):
    __tablename__ = "factures"
    
    # Core fields
    description = Column(String(1000), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    
    # Invoice fields
    invoice_number = Column(String(50), unique=True, nullable=False)
    due_date = Column(DateTime, nullable=False)
    paid_date = Column(DateTime, nullable=True)
    
    # Status and metadata
    status = Column(String(50), default="EN_ATTENTE")  # EN_ATTENTE, PAYEE
    type = Column(String(50), default="Expense")
    currency = Column(String(10), default="TND")
    
    # ✅ Payment tracking
    paid_amount = Column(Numeric(10, 2), default=0.0, nullable=False)  # Amount already paid
    
    # Foreign keys
    organization_id = Column(String(36), ForeignKey("associations.id"), nullable=False)
    organization = relationship("Association", back_populates="factures")
    
    # Optional references (deprecated - kept for backward compatibility)
    user_id = Column(String(36), ForeignKey("users.id"))
    user = relationship("User")
    
    # Contributions/assistance requests for this facture
    contributions = relationship("Contribution", back_populates="facture", cascade="all, delete-orphan")

    @property
    def tva_rate(self):
        return 0.0

    @property
    def total_amount(self):
        return self.amount