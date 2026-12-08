from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
import bcrypt
from fastapi import HTTPException, status
from ..config.settings import settings
from typing import Dict, Any, Optional

def hash_password(password: str) -> str:
    """Hash password with bcrypt (truncate to 72 bytes for bcrypt compatibility)"""
    # bcrypt has a max password length of 72 bytes
    # Truncate at byte level FIRST, before converting back to string
    password_bytes = password.encode('utf-8')
    truncated_bytes = password_bytes[:72]
    
    # Safely decode back to string, ignoring any incomplete multi-byte chars
    truncated_password = truncated_bytes.decode('utf-8', errors='ignore')
    
    # Use bcrypt directly (faster and more compatible)
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(truncated_password.encode('utf-8'), salt)
    return hashed.decode('utf-8')

def verify_password(plain: str, hashed: str) -> bool:
    """Verify plain password matches hash (truncate to 72 bytes for bcrypt compatibility)"""
    # bcrypt has a max password length of 72 bytes
    # Truncate at byte level FIRST, before converting back to string
    password_bytes = plain.encode('utf-8')
    truncated_bytes = password_bytes[:72]
    
    # Safely decode back to string, ignoring any incomplete multi-byte chars
    truncated_password = truncated_bytes.decode('utf-8', errors='ignore')
    
    # Use bcrypt directly for verification
    return bcrypt.checkpw(truncated_password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(data: Dict[str, Any]) -> str:
    """Create JWT access token with user id and role"""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({
        "exp": int(expire.timestamp()),
        "type": "access"
    })
    
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def create_refresh_token(data: Dict[str, Any]) -> str:
    """Create JWT refresh token (7 days)"""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": int(expire.timestamp()), "type": "refresh"})
    
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def decode_token(token: str) -> Dict[str, Any]:
    """Decode and verify JWT token"""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")