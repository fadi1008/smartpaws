"""Facture Schemas - Request/Response models for factures"""

from pydantic import BaseModel, Field, validator, root_validator
from typing import Optional, List
from datetime import datetime
from decimal import Decimal


class FactureCreateRequest(BaseModel):
    """Request model for creating a facture"""
    organization_id: str = Field(..., min_length=1)
    amount: Decimal = Field(..., gt=0, decimal_places=2)
    tva_rate: float = Field(default=20.0, ge=0, le=100)
    description: str = Field(..., min_length=10, max_length=1000)
    invoice_number: str = Field(..., min_length=1, max_length=50)
    due_date: datetime
    
    @validator('amount')
    def validate_amount(cls, v):
        if v <= 0:
            raise ValueError('Amount must be greater than 0')
        return v


class FactureUpdateRequest(BaseModel):
    """Request model for updating a facture"""
    amount: Optional[Decimal] = Field(None, gt=0, decimal_places=2)
    tva_rate: Optional[float] = Field(None, ge=0, le=100)
    description: Optional[str] = Field(None, min_length=10, max_length=1000)
    status: Optional[str] = Field(None, regex="^(EN_ATTENTE|PAYEE)$")
    due_date: Optional[datetime] = None


class FactureStatusUpdateRequest(BaseModel):
    """✅ Request model for updating facture status only"""
    status: str = Field(..., regex="^(EN_ATTENTE|PAYEE)$")


class FacturePaymentRequest(BaseModel):
    """✅ Request model for updating paid_amount"""
    paid_amount: Decimal = Field(..., ge=0, decimal_places=2)


class FactureResponse(BaseModel):
    """Response model for facture"""
    id: str
    organization_id: str
    invoice_number: str
    amount: Decimal
    tva_rate: float
    total_amount: Optional[Decimal] = None
    description: str
    status: str
    paid_amount: Decimal = Field(default=Decimal('0'))  # ✅ Amount already paid
    remaining_amount: Optional[Decimal] = None  # ✅ Calculated: total_amount - paid_amount
    due_date: datetime
    paid_date: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        orm_mode = True
    
    @root_validator
    def calculate_fields(cls, values):
        """✅ Calculate total_amount and remaining_amount"""
        # Calculate total_amount if not provided
        if not values.get('total_amount'):
            amount = values.get('amount')
            tva_rate = values.get('tva_rate', 0)
            if amount:
                total = amount + (amount * Decimal(tva_rate) / 100)
                values['total_amount'] = total
        
        # Calculate remaining_amount
        total_amount = values.get('total_amount')
        paid_amount = values.get('paid_amount') or Decimal('0')
        
        if total_amount:
            values['remaining_amount'] = total_amount - paid_amount
        
        return values


class FactureDetailResponse(FactureResponse):
    """Detailed response for facture with organization info"""
    organization_name: Optional[str] = None
    payment_method: Optional[str] = None
    notes: Optional[str] = None


class FactureListResponse(BaseModel):
    """Response model for facture list"""
    total: int
    items: List[FactureResponse]
    total_amount: Decimal
    paid_amount: Decimal
    pending_amount: Decimal


class FactureStats(BaseModel):
    """Facture statistics"""
    total_factures: int
    total_amount: Decimal
    paid_amount: Decimal
    pending_amount: Decimal
    average_amount: Decimal
    unpaid_count: int
