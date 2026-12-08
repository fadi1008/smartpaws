from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ....config.database import SessionLocal
from ....services.auth_service import AuthService
from ....schemas.user import UserCreateRequest, UserResponse
from ....schemas.auth import LoginRequest, TokenResponse
from ....core.exceptions import SmartPawsException
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["authentication"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.post("/signup", response_model=TokenResponse, status_code=201)
async def signup(user_data: UserCreateRequest, db: Session = Depends(get_db)):
    """
    Register new user
    
    **Example Request:**
    ```json
    {
        "name": "Ahmed Ali",
        "email": "ahmed@example.com",
        "password": "SecurePass123",
        "phone": "+216 91 234 567",
        "location": "Tunis"
    }
    ```
    """
    try:
        logger.info(f"📝 Signup attempt for: {user_data.email}")
        service = AuthService(db)
        result = service.register(user_data)
        logger.info(f"✅ Signup successful for: {user_data.email}")
        return TokenResponse(
            access_token=result["access_token"],
            refresh_token=result["refresh_token"],
            user=result["user"]
        )
    except SmartPawsException as e:
        logger.warning(f"⚠️  SmartPaws exception during signup: {e.message}")
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        logger.error(f"❌ Unexpected error during signup: {type(e).__name__}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Internal server error during signup")

@router.post("/login", response_model=TokenResponse)
async def login(credentials: LoginRequest, db: Session = Depends(get_db)):
    """
    Login
    
    **Example Request:**
    ```json
    {
        "email": "ahmed@example.com",
        "password": "SecurePass123"
    }
    ```
    """
    try:
        service = AuthService(db)
        result = service.login(credentials.email, credentials.password)
        logger.info(f" Login successful for {credentials.email}")
        return TokenResponse(
            access_token=result["access_token"],
            refresh_token=result["refresh_token"],
            user=result["user"]  # AuthService retourne déjà UserResponse
        )
    except SmartPawsException as e:
        logger.error(f"❌ SmartPaws exception during login: {e.message}")
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        logger.error(f"❌ Unexpected error during login: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Internal server error during login")

@router.post("/logout")
async def logout():
    """
    Logout - Clear tokens on client side (this endpoint is mainly for audit/logging)
    Tokens are managed on the client via AsyncStorage
    """
    logger.info("✅ User logged out")
    return {"message": "Logged out successfully"}