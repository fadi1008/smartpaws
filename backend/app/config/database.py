from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from typing import Generator
from .settings import settings
import logging

logger = logging.getLogger(__name__)

def _silence_sqlalchemy_logging() -> None:
    """Force SQLAlchemy loggers to stay quiet, even if other modules set INFO."""
    for name in (
        'sqlalchemy',
        'sqlalchemy.engine',
        'sqlalchemy.engine.Engine',
        'sqlalchemy.pool',
        'sqlalchemy.orm',
    ):
        noisy_logger = logging.getLogger(name)
        noisy_logger.setLevel(logging.ERROR)
        noisy_logger.propagate = False


# Ensure SQLAlchemy logging is quiet at import time (before engine creation)
_silence_sqlalchemy_logging()

# Create engine with Neon connection
engine = create_engine(
    settings.DATABASE_URL,
    # Only enable SQL echo when explicit DEBUG log level is active
    echo=(settings.DEBUG and settings.LOG_LEVEL.upper() == 'DEBUG'),
    pool_pre_ping=True,
    pool_size=100,          # Increased to 100 for concurrent requests
    max_overflow=50,        # Increased to 50 for overflow capacity
    pool_recycle=3600,      # Recycle connections every hour
    connect_args={"connect_timeout": 10},
)

# Re-apply after engine creation in case SQLAlchemy adjusts logger levels internally
_silence_sqlalchemy_logging()

SessionLocal = sessionmaker(
    bind=engine, 
    autocommit=False, 
    autoflush=False,
    expire_on_commit=False  # ✅ Prevent ORM objects from expiring when session closes
)

def get_db() -> Generator[Session, None, None]:
    """Dependency to get database session"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    """Create all database tables"""
    from ..models.base import Base
    # ✅ CRITICAL: Import all models to ensure they are registered with SQLAlchemy
    # before calling create_all()
    from ..models.user import User
    from ..models.signalement import Signalement
    from ..models.notification import Notification
    from ..models.device import Device
    from ..models.adoption import Adoption
    from ..models.reclamation import Reclamation
    from ..models.animal import Animal
    from ..models.association import Association
    from ..models.facture import Facture
    from ..models.contribution import Contribution
    from ..models.veterinaire import Veterinaire
    
    logger.info("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    logger.info("✅ Database tables created!")