from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
from .config.database import init_db
from .core.exceptions import SmartPawsException
from .api.v1.router import router as api_v1
from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
import time
import asyncio
from h11._util import LocalProtocolError  # ✅ Import for graceful handling


# Configure logging from settings (reads .env via app.config.settings)
from .config.settings import settings

LOG_LEVEL = getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO)
logging.basicConfig(
    level=LOG_LEVEL,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Ensure our application logger and uvicorn error logger emit INFO+ messages
logging.getLogger('app').setLevel(logging.INFO)
logging.getLogger('uvicorn.error').setLevel(logging.INFO)

# Force-silence noisy third-party loggers (APSheduler, asyncio)
# Allow enabling SQL logging temporarily via ENABLE_SQL_LOGGING=1
enable_sql_logging = os.getenv("ENABLE_SQL_LOGGING", "0") == "1"
for noisy in (
    'apscheduler',
    'asyncio',
):
    nl = logging.getLogger(noisy)
    nl.setLevel(logging.ERROR)
    nl.propagate = False

# SQLAlchemy logging: enable only when explicitly requested to profile SQL
if enable_sql_logging:
    logging.getLogger('sqlalchemy.engine').setLevel(logging.INFO)
    logging.getLogger('sqlalchemy.pool').setLevel(logging.WARNING)
    logger.info("✅ SQL logging enabled (ENABLE_SQL_LOGGING=1)")
else:
    for noisy in (
        'sqlalchemy.engine',
        'sqlalchemy.pool',
        'sqlalchemy.orm',
        'sqlalchemy',
    ):
        nl = logging.getLogger(noisy)
        nl.setLevel(logging.ERROR)
        nl.propagate = False


# Add a global filter to suppress noisy logger records early
class _NoisyFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        # Suppress loggers that start with these prefixes
        noisy_prefixes = ('sqlalchemy', 'apscheduler', 'asyncio')
        for p in noisy_prefixes:
            if record.name.startswith(p):
                return False
        return True

# Attach filter to root logger so it applies to all handlers
root_logger = logging.getLogger()
root_logger.addFilter(_NoisyFilter())
for handler in root_logger.handlers:
    handler.addFilter(_NoisyFilter())

# Ensure Uvicorn access logs remain visible
uvicorn_access_logger = logging.getLogger('uvicorn.access')
uvicorn_access_logger.setLevel(logging.INFO)
# Add a dedicated handler so access logs are emitted regardless of root logger level
access_handler = logging.StreamHandler()
access_handler.setLevel(logging.INFO)
access_handler.setFormatter(logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s'))
uvicorn_access_logger.addHandler(access_handler)
uvicorn_access_logger.propagate = False

# Ensure Uvicorn error logs (exceptions, tracebacks) are visible
uvicorn_error_logger = logging.getLogger('uvicorn.error')
uvicorn_error_logger.setLevel(logging.INFO)
error_handler = logging.StreamHandler()
error_handler.setLevel(logging.INFO)
error_handler.setFormatter(logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s'))
uvicorn_error_logger.addHandler(error_handler)
uvicorn_error_logger.propagate = True

# Dedicated error stream for uncaught exceptions (ensures ERRORs are always printed)
error_stream = logging.StreamHandler()
error_stream.setLevel(logging.ERROR)
error_stream.setFormatter(logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s'))
# Attach to uvicorn.error and the application logger so stacktraces are visible
uvicorn_error_logger.addHandler(error_stream)
logger.addHandler(error_stream)
logger.propagate = True


# ✅ Cache-optimized static files serving
class CacheStaticFiles(StaticFiles):
    """StaticFiles with aggressive caching + CORS for image assets
    
    - Cache-Control: public, max-age=31536000 (1 year for versioned assets)
    - CORS headers for cross-origin image loading
    - Immutable flag for versioned assets
    """
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        
        # ✅ Cache headers for 1 year (31536000 seconds)
        # Browser will cache images aggressively
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        response.headers["Expires"] = "Wed, 21 Oct 2027 07:28:00 GMT"
        
        # ✅ CORS headers - Allow images to be loaded from any origin
        # Critical for Expo (localhost:8081) loading images from backend (localhost:8000)
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, HEAD, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        response.headers["Access-Control-Max-Age"] = "3600"
        
        # ✅ Security headers
        response.headers["X-Content-Type-Options"] = "nosniff"
        
        return response


# Lifespan context manager for startup/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info(f"🚀 Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    
    # ⏰ Initialize APScheduler for background jobs (lazy import)
    try:
        from apscheduler.schedulers.background import BackgroundScheduler
        from sqlalchemy.orm import sessionmaker
        from .config.database import engine
        
        scheduler = BackgroundScheduler()
        
        def check_expired_assignments_job():
            """Background job kept for compatibility with signalement status handling."""
            try:
                # Create a new database session for this job
                SessionLocal = sessionmaker(bind=engine)
                db_session = SessionLocal()
                
                from .services.signalement_status_service import SignalementStatusService
                status_service = SignalementStatusService(db_session)
                count = status_service.check_expired_assignments()
                
                if count > 0:
                    logger.info(f"⏰ Background job: Released {count} expired assignments")
                
                db_session.close()
            except Exception as e:
                logger.error(f"❌ Error in check_expired_assignments_job: {str(e)}")
        
        # Add job to run every 1 minute
        scheduler.add_job(
            check_expired_assignments_job,
            trigger="interval",
            minutes=1,
            id="check_expired_assignments",
            name="Check and release expired assignments"
        )
        scheduler.start()
        logger.info("✅ APScheduler started - signalement maintenance job scheduled every 1 minute")
    except ImportError:
        logger.warning("⚠️  APScheduler not available - background jobs disabled")
        scheduler = None
    except Exception as e:
        logger.error(f"❌ Failed to initialize scheduler: {str(e)}")
        scheduler = None
    
    try:
        logger.info("Initializing database...")
        init_db()
        logger.info("✅ Database initialized successfully")
    except Exception as e:
        logger.error(f"❌ Database initialization failed: {e}")
        raise
    
    yield
    
    # Shutdown
    logger.info(f"🛑 Shutting down {settings.APP_NAME}")
    try:
        if scheduler and scheduler.running:
            scheduler.shutdown(wait=True)
            logger.info("✅ APScheduler shut down gracefully")
    except Exception as e:
        logger.error(f"⚠️  Error shutting down scheduler: {str(e)}")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    redirect_slashes=False,  # ✅ DISABLED to prevent 307 infinite redirect loops
    lifespan=lifespan
)

# ✅ CORS Middleware - MUST be first
# Use origins from settings to ensure consistency
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
    max_age=3600,
)

# ✅ TIMEOUT MIDDLEWARE - Prevent request hangs (60 seconds timeout)
@app.middleware("http")
async def timeout_middleware(request: Request, call_next):
    """Timeout middleware - prevents requests from hanging beyond 60 seconds"""
    try:
        response = await asyncio.wait_for(call_next(request), timeout=60.0)
        return response
    except asyncio.TimeoutError:
        logger.error(f"⏱️ REQUEST TIMEOUT: {request.method} {request.url.path} exceeded 60 seconds")
        return JSONResponse(
            status_code=504,
            content={
                "success": False,
                "error": {
                    "message": "Request timeout - operation took too long",
                    "code": "REQUEST_TIMEOUT"
                }
            }
        )

# ✅ REQUEST LOGGING MIDDLEWARE with Performance Metrics
@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log requests with duration for performance debugging"""
    start_time = time.time()
    request_line = f"{request.method} {request.url.path}"
    
    logger.info(f"📨 {request_line}")
    print(f"📨 {request_line}", flush=True)
    
    if settings.DEBUG:
        logger.debug(f"  Origin: {request.headers.get('origin', 'N/A')}")
    
    response = None
    try:
        response = await call_next(request)
        return response
    except LocalProtocolError:
        # ✅ Client disconnected - connection already broken, don't try to respond
        logger.warning(f"⚠️ Client disconnect: {request.method} {request.url.path}")
        raise
    except Exception as e:
        logger.error(f"❌ Request failed: {e}", exc_info=settings.DEBUG)
        raise
    finally:
        # Calculate duration
        duration = time.time() - start_time
        
        # Only log response details if response was successfully created
        if response:
            completed_line = f"{request.method} {request.url.path} - {duration:.2f}s - Status: {response.status_code}"
            if duration > 1.0:
                logger.warning(f"⏱️  SLOW: {completed_line}")
                print(f"⏱️  SLOW: {completed_line}", flush=True)
            elif duration > 0.5:
                logger.info(f"⏱️  {completed_line}")
                print(f"⏱️  {completed_line}", flush=True)
            else:
                logger.debug(f"✅ {completed_line}")
        else:
            logger.debug(f"⏱️ {request_line} - {duration:.2f}s")



# Exception Handlers

# SmartPaws Custom Exception Handler
@app.exception_handler(SmartPawsException)
async def smartpaws_exception_handler(request: Request, exc: SmartPawsException):
    logger.warning(f"⚠️  SmartPaws Exception: {exc.message} (code: {exc.code})")
    response = JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {
                "message": exc.message,
                "code": exc.code,
            }
        }
    )
    
    # Explicitly add CORS headers to exception response
    origin = request.headers.get("origin")
    if origin and origin in settings.CORS_ORIGINS:
        response.headers["access-control-allow-origin"] = origin
        response.headers["access-control-allow-credentials"] = "true"
    elif not origin and "*" in settings.CORS_ORIGINS:
        response.headers["access-control-allow-origin"] = "*"
    
    return response


# Pydantic Validation Error Handler
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    logger.warning(f"⚠️  Validation error: {exc.errors()}")
    response = JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": {
                "message": "Validation error",
                "code": "VALIDATION_ERROR",
                "details": exc.errors()
            }
        }
    )
    
    # Explicitly add CORS headers to validation error response
    origin = request.headers.get("origin")
    if origin and origin in settings.CORS_ORIGINS:
        response.headers["access-control-allow-origin"] = origin
        response.headers["access-control-allow-credentials"] = "true"
    elif not origin and "*" in settings.CORS_ORIGINS:
        response.headers["access-control-allow-origin"] = "*"
    
    return response


# Global Exception Handler for unhandled errors
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # ✅ Gracefully ignore LocalProtocolError - it means client disconnected after response sent
    if isinstance(exc, LocalProtocolError):
        logger.debug(f"⚠️ Client disconnected: {exc}")
        # Don't try to respond - connection already failed
        return JSONResponse(status_code=500, content={"error": "Connection error"})
    
    logger.error(f"❌ Unhandled exception: {type(exc).__name__}: {str(exc)}", exc_info=True)
    
    # Log the full request details for debugging (only in DEBUG mode)
    if settings.DEBUG:
        logger.debug(f"  Method: {request.method}")
        logger.debug(f"  Path: {request.url.path}")
        logger.debug(f"  Origin: {request.headers.get('origin', 'N/A')}")
    
    response = JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": {
                "message": "Internal server error",
                "code": "INTERNAL_ERROR",
                "details": str(exc) if settings.DEBUG else None
            }
        }
    )
    
    # Explicitly add CORS headers to error response
    origin = request.headers.get("origin")
    if origin and origin in settings.CORS_ORIGINS:
        response.headers["access-control-allow-origin"] = origin
        response.headers["access-control-allow-credentials"] = "true"
    elif not origin and "*" in settings.CORS_ORIGINS:
        response.headers["access-control-allow-origin"] = "*"
    
    return response


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT
    }


@app.get("/")
async def root():
    return {
        "message": f"Welcome to {settings.APP_NAME}",
        "version": settings.APP_VERSION,
        "docs": "/api/docs",
        "health": "/health",
    }


@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    return Response(status_code=204)


# Static files serving for uploads (avatars, images, etc.)
# ✅ IMPROVED: Uses CacheStaticFiles with aggressive caching for performance
# NOTE: Avatars are now served via API endpoint /api/v1/users/avatar/{filename}
# This provides proper CORS headers. StaticFiles is kept as fallback.
uploads_dir = Path(__file__).parent.parent / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)
try:
    # Use optimized caching static files handler
    # Browser will cache images for 1 year (31536000 seconds)
    app.mount("/uploads", CacheStaticFiles(directory=str(uploads_dir)), name="uploads")
    logger.info(f"✅ Static files mounted at /uploads from {uploads_dir}")
    logger.info("  📦 Cache headers: public, max-age=31536000 (1 year for versioned assets)")
except Exception as e:
    logger.warning(f"⚠️  Could not mount static files: {e}")


app.include_router(api_v1)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        access_log=True,
        log_level=settings.LOG_LEVEL.lower(),
        limit_upload_size=settings.MAX_UPLOAD_SIZE  # 50 MB upload limit
    )