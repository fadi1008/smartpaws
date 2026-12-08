from fastapi import APIRouter
from .endpoints import auth, users, animals, animal_photos, signalements, signalement_photos, adoptions, factures, contributions, reclamations, notifications, devices, admin, associations, ai

router = APIRouter(prefix="/api/v1")
router.include_router(auth.router)
router.include_router(users.router)
router.include_router(animals.router)
router.include_router(animal_photos.router, prefix="/animals")
router.include_router(signalements.router)
router.include_router(signalement_photos.router, prefix="/signalements")
router.include_router(adoptions.router)
router.include_router(factures.router)
router.include_router(contributions.router)
router.include_router(reclamations.router)
router.include_router(notifications.router)
router.include_router(devices.router)
router.include_router(admin.router)
router.include_router(associations.router)
router.include_router(ai.router)
