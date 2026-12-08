"""Pytest configuration and shared fixtures for integration tests"""

import os
import sys
from pathlib import Path

# Ensure backend root is on sys.path so 'app' is an importable package
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

# Pre-import app package and create top-level aliases so tests can use
# imports like `from models.base import ...` while modules inside the
# package keep their package context for relative imports.
import importlib
try:
    app_pkg = importlib.import_module("app")
    # Attempt to import common subpackages to populate sys.modules
    for sub in ("models", "services", "repositories", "schemas", "config", "core", "api", "utils"):
        full = f"app.{sub}"
        try:
            importlib.import_module(full)
            # If app.<sub> loaded, alias it as a top-level module name
            if full in sys.modules:
                sys.modules[sub] = sys.modules[full]
        except Exception:
            # Not all subpackages exist in every environment; ignore
            pass
except Exception:
    # If importing app package fails, tests will still try to import modules
    pass

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from models.base import BaseModel

# Ignore legacy backup test files that are not valid Python packages.
collect_ignore = ["test_api_comprehensive.backup.py"]

# Import all models so they register with SQLAlchemy metadata
from models.user import User
from models.animal import Animal
from models.signalement import Signalement
from models.adoption import Adoption
from models.facture import Facture
from models.reclamation import Reclamation
from models.notification import Notification
from models.association import Association
from models.veterinaire import Veterinaire


@pytest.fixture(scope="session")
def test_db_engine():
    """Create test database engine for the entire test session"""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False}
    )
    BaseModel.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture(scope="function")
def test_db(test_db_engine) -> Session:
    """Create test database session (function-scoped for isolation)"""
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_db_engine)
    connection = test_db_engine.connect()
    transaction = connection.begin()
    session = SessionLocal(bind=connection)
    
    yield session
    
    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture(autouse=True)
def reset_modules():
    """Reset modules before each test to avoid state leakage"""
    yield
    # Cleanup could be done here if needed


def pytest_configure(config):
    """Configure pytest with custom options"""
    config.addinivalue_line(
        "markers", "integration: mark test as integration test"
    )
    config.addinivalue_line(
        "markers", "unit: mark test as unit test"
    )
    config.addinivalue_line(
        "markers", "workflow: mark test as workflow test"
    )
    config.addinivalue_line(
        "markers", "rbac: mark test as RBAC test"
    )


def pytest_collection_modifyitems(config, items):
    """Automatically mark tests based on their location"""
    for item in items:
        if "test_repositories.py" in str(item.fspath):
            item.add_marker(pytest.mark.integration)
        elif "test_services.py" in str(item.fspath):
            item.add_marker(pytest.mark.integration)
        elif "test_endpoints_rbac.py" in str(item.fspath):
            item.add_marker(pytest.mark.rbac)
        elif "test_workflows.py" in str(item.fspath):
            item.add_marker(pytest.mark.workflow)
