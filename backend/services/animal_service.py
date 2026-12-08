"""Proxy module to allow tests to import `services.animal_service` while
executing the real implementation under `app.services.animal_service`.
"""
from importlib import import_module
_mod = import_module("app.services.animal_service")
from app.services.animal_service import *
