#!/usr/bin/env python
"""
Optimized server startup script with httptools for better connection handling
Usage: python run_server.py
"""

import uvicorn
import sys
import logging
from app.config.settings import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Detect optional HTTP engines to avoid ImportError in worker subprocesses
try:
    import httptools  # type: ignore
    _HTTP_ENGINE = "httptools"
except Exception:
    _HTTP_ENGINE = None

def run_server():
    """
    Start Uvicorn server with optimized settings:
    - httptools: Better handling of client disconnections (no LocalProtocolError spam)
    - info log level: Only essential logs
    - Graceful timeouts
    """
    
    logger.info("🚀 Starting SmartPaws Backend Server")
    logger.info("Configuration:")
    http_desc = f"{_HTTP_ENGINE}" if _HTTP_ENGINE else "h11 (fallback)"
    logger.info(f"  - HTTP Engine: {http_desc}")
    logger.info(f"  - Log Level: {settings.LOG_LEVEL.lower()} (from .env)")
    logger.info("  - Host: 0.0.0.0")
    logger.info("  - Port: 8000")
    logger.info("  - Reload: auto-reload on code changes ✅")
    
    # Choose http param only if optional engine is available to avoid worker ImportError
    uvicorn_kwargs = dict(
        app="app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        # Keep Uvicorn at INFO so request access logs remain visible.
        # SQLAlchemy noise is suppressed separately in app/config/database.py.
        log_level="info",
        interface="auto",
        workers=1,
        access_log=True,
        use_colors=True,
    )

    if _HTTP_ENGINE:
        uvicorn_kwargs["http"] = _HTTP_ENGINE

    try:
        uvicorn.run(**uvicorn_kwargs)
    except KeyboardInterrupt:
        logger.info("🛑 Server stopped")
        sys.exit(0)
    except Exception as e:
        logger.error(f"❌ Server error: {e}")
        sys.exit(1)
    except KeyboardInterrupt:
        logger.info("🛑 Server stopped")
        sys.exit(0)
    except Exception as e:
        logger.error(f"❌ Server error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    run_server()
