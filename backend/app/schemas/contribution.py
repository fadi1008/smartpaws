"""Contribution Request Schemas - Request/Response models for contribution requests"""

from pydantic import BaseModel, Field, validator
from typing import Optional
from datetime import datetime
from decimal import Decimal


class ContributionRequestCreate(BaseModel):
    """Request model for creating a contribution request"""
    facture_id: str = Field(..., min_length=1)
    proposed_amount: Decimal = Field(..., gt=0, decimal_places=2)
    description: Optional[str] = Field(None, max_length=1000)
    
    @validator('proposed_amount')
    def validate_amount(cls, v):
        if v <= 0:
            raise ValueError('Amount must be greater than 0')
        return v


class ContributionRequestUpdate(BaseModel):
    """Request model for updating contribution status"""
    status: str = Field(..., regex="^(En attente|Acceptée|Refusée|Annulée)$")
    response_message: Optional[str] = Field(None, max_length=1000)


class ContributionRequestResponse(BaseModel):
    """Response model for contribution request"""
    id: str
    facture_id: str
    contributor_id: str
    contributor_name: str
    contributor_phone: Optional[str] = None
    contributor_email: str
    proposed_amount: Decimal
    description: Optional[str] = None
    status: str
    response_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    responded_at: Optional[datetime] = None
    notification_sent: bool
    
    class Config:
        orm_mode = True


class ContributionRequestListResponse(BaseModel):
    """Response model for contribution requests list"""
    total: int
    items: list[ContributionRequestResponse]
    by_status: dict[str, int]  # Count by status


class FactureWithContributionsResponse(BaseModel):
    """Facture response with contributions tracking"""
    id: str
    organization_id: str
    invoice_number: str
    amount: Decimal
    tva_rate: float
    total_amount: Optional[Decimal] = None
    description: str
    status: str
    paid_amount: Decimal = 0
    due_date: datetime
    paid_date: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    
    # Contributions tracking
    total_contributions: int = 0  # Number of contribution requests
    total_contributed_amount: Decimal = 0  # Total amount proposed
    remaining_amount: Decimal = 0
    is_fully_covered: bool = False
    contributions_by_status: dict[str, int] = {}  # e.g., {"En attente": 2, "Acceptée": 1}
    contributions: list[ContributionRequestResponse] = []
    
    class Config:
        orm_mode = True


class ContributorProfile(BaseModel):
    """Public profile info of contributor (sent in notifications)"""
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    avatar: Optional[str] = None
    is_verified: bool = False


class ContributionNotification(BaseModel):
    """Notification payload sent to facture owner"""
    contributor: ContributorProfile
    facture_id: str
    proposed_amount: Decimal
    message: str
    created_at: datetime


# Backward-compatible aliases with clearer naming.
ContributionCreateRequest = ContributionRequestCreate
ContributionUpdateRequest = ContributionRequestUpdate
ContributionResponse = ContributionRequestResponse
ContributionListResponse = ContributionRequestListResponse
