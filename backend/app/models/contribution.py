from sqlalchemy import Column, String, Numeric, DateTime, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship
from .base import BaseModel


class Contribution(BaseModel):
    """Model for tracking contribution/assistance requests for factures."""
    
    __tablename__ = "contribution_requests"
    
    # Foreign keys
    facture_id = Column(String(36), ForeignKey("factures.id"), nullable=False, index=True)
    facture = relationship("Facture", back_populates="contributions")
    
    contributor_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    contributor = relationship("User", foreign_keys=[contributor_id])
    
    # Organization that owns the facture
    owner_organization_id = Column(String(36), ForeignKey("associations.id"), nullable=False, index=True)
    owner_organization = relationship("Association", foreign_keys=[owner_organization_id])
    
    # Contribution details
    proposed_amount = Column(Numeric(10, 2), nullable=False)  # Amount the user wants to contribute
    description = Column(Text, nullable=True)  # Message from contributor
    
    # Status of the contribution request
    # Statuses: "En attente" (waiting for response), "Acceptée" (accepted), "Refusée" (rejected), "Annulée" (cancelled)
    status = Column(String(50), default="En attente", nullable=False)
    
    # Contact info from contributor (denormalized for quick notification access)
    contributor_name = Column(String(255), nullable=False)
    contributor_phone = Column(String(20), nullable=True)
    contributor_email = Column(String(255), nullable=False)
    
    responded_at = Column(DateTime, nullable=True)
    
    # Response from organization
    response_message = Column(Text, nullable=True)
    
    # Notification tracking
    notification_sent = Column(Boolean, default=False)


# Backward-compatible alias used by the existing codebase.
ContributionRequest = Contribution
