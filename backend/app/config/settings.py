from pydantic import BaseSettings
import os

class Settings(BaseSettings):
    # App
    APP_NAME: str = "SmartPaws API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True  # Enable in development for CORS and debugging
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    
    # ✅ Backend Base URL - Used for absolute image URLs
    # Ensures images are loaded from correct origin (not from client :8081)
    # For physical devices on LAN, use the actual PC IP: 192.168.1.12
    BACKEND_BASE_URL: str = os.getenv("BACKEND_BASE_URL", "http://192.168.1.12:8000")
    
    # Database (from .env)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "change-me-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    
    # Upload/Payload Limits
    MAX_UPLOAD_SIZE: int = 50 * 1024 * 1024  # 50 MB for base64 images
    
    # CORS - Explicit origins (cannot use ["*"] with credentials=True)
    CORS_ORIGINS: list = [
        # Localhost (development)
        "http://localhost:8081",
        "http://127.0.0.1:8081",
        "http://localhost:8082",
        "http://127.0.0.1:8082",
        "http://localhost:8083",
        "http://127.0.0.1:8083",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        # Physical Device on LAN (current interfaces)
        "http://192.168.1.12:8081",
        "http://192.168.1.12:8082",
        "http://192.168.1.12:8083",
        "http://192.168.56.1:8081",
        "http://192.168.56.1:8082",
        "http://192.168.56.1:8083",
        # Legacy IP (for backward compatibility during migration)
        "http://192.168.1.31:8081",
        "http://192.168.1.31:8082",
        "http://192.168.1.31:8083",
        # Legacy IPs
        "http://192.168.1.11:8081",
        "http://192.168.1.11:8082",
        "http://192.168.1.11:8083",
        "http://192.168.40.107:8081",
        "http://192.168.40.107:8082",
        "http://192.168.40.107:8083",
        "http://192.168.1.50:8081",
        "http://192.168.1.50:8082",
        "http://192.168.1.50:8083",
        "http://172.16.49.86:8081",
        "http://172.16.49.86:8082",
        "http://172.16.49.86:8083",
        "http://172.16.20.80:8081",
        "http://172.16.20.80:8082",
        "http://172.16.20.80:8083",
        # Android Emulator
        "http://10.0.2.2:8081",
        # Alternative ports
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]
    
    # Logging
    LOG_LEVEL: str = "INFO"
    
    class Config:
        env_file = ".env"

settings = Settings()