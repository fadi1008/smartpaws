"""API v1 endpoints module"""
from . import auth
from . import users
from . import animals
from . import animal_photos
from . import signalements
from . import signalement_photos
from . import adoptions
from . import factures
from . import contributions
from . import reclamations
from . import notifications
from . import devices
from . import admin
from . import associations
from . import ai

__all__ = ["auth", "users", "animals", "animal_photos", "signalements", "signalement_photos", "adoptions", "factures", "contributions", "reclamations", "notifications", "devices", "admin", "associations", "ai"]
