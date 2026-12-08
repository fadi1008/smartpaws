"""AI Endpoints - API routes for AI diagnostics and chatbot"""

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from ....core.dependencies import get_db, get_current_user_optional
from ....models.user import User
from ....services.ai_service import AIService
from ....schemas.ai import SkinDiagnosisResponse, DiagnosisDetail
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/diagnose-skin", response_model=SkinDiagnosisResponse, status_code=status.HTTP_200_OK)
async def diagnose_skin(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """
    Diagnose skin disease in dogs from image
    
    - Accepts image file (JPG, PNG)
    - Returns predicted disease class and confidence scores
    - Suitable for: dermatitis, fungal infections, ringworm, demodicosis, hypersensitivity, or healthy skin
    """
    try:
        service = AIService(db)
        result = await service.diagnose_skin_from_upload(file)
        return result
    except Exception as e:
        logger.error(f"Error in skin diagnosis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error processing image: {str(e)}"
        )


@router.post("/chat", response_model=dict, status_code=status.HTTP_200_OK)
async def chat(
    message: dict,
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """
    Chat with AI Assistant about animal health and care
    
    Request body:
    {
        "question": "How to prevent skin diseases in dogs?",
        "context": "dog" | "cat" | "general"
    }
    """
    try:
        question = message.get("question", "")
        context = message.get("context", "general")
        
        if not question or not question.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Question cannot be empty"
            )
        
        service = AIService(db)
        response = await service.get_ai_response(question, context)
        
        return {
            "question": question,
            "answer": response,
            "context": context,
            "status": "success"
        }
    except Exception as e:
        logger.error(f"Error in chat: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error processing chat: {str(e)}"
        )
