"""Pydantic schemas for AI operations"""

from pydantic import BaseModel
from typing import Dict, List, Optional


class DiagnosisDetail(BaseModel):
    disease: str
    confidence: float
    description: str
    recommendations: List[str]


class SkinDiagnosisResponse(BaseModel):
    primary_diagnosis: DiagnosisDetail
    all_predictions: Dict[str, float]  # disease: confidence_score
    message: str
    status: str


class ChatMessageRequest(BaseModel):
    question: str
    context: Optional[str] = "general"  # dog, cat, general


class ChatResponse(BaseModel):
    question: str
    answer: str
    context: str
    status: str
