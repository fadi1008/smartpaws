from sqlalchemy.orm import Session
from datetime import datetime
from ..core.security import hash_password, verify_password, create_access_token, create_refresh_token
from ..core.exceptions import EmailAlreadyExistsError, AuthenticationError
from app.repositories.user_repo import UserRepository
from app.services.permission_service import PermissionService
from app.schemas.user import UserCreateRequest, UserResponse
from app.models.association import Association
from app.models.user import UserRole
import logging

logger = logging.getLogger(__name__)

class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)
        self.permission_service = PermissionService(db)
    
    def register(self, user_data: UserCreateRequest) -> dict:
        """Register new user with permissions"""
        if self.user_repo.get_by_email(user_data.email):
            raise EmailAlreadyExistsError(user_data.email)
        
        user_dict = user_data.dict()
        password = user_dict.pop("password")
        user_dict["password_hash"] = hash_password(password)
        # Security/business rule: signup always creates benevole users.
        user_dict["role"] = UserRole.BENEVOLE
        
        user = self.user_repo.create(user_dict)
        
        role_value = user.get_role_value() if user.role else "benevole"
        logger.info(f"✅ User registered: {user.email} as {role_value}")
        
        # Récupérer les permissions
        permissions = self.permission_service.get_user_permissions(user.id)
        
        # Générer les tokens
        tokens = self._generate_tokens(user.id, role_value)
        
        # Retourner le user avec permissions
        user_response = UserResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            phone=user.phone,
            location=user.location,
            region=user.region,  # ✅ NEW
            association_id=getattr(user, "association_id", None),
            role=role_value,
            avatar=user.avatar,
            is_active=user.is_active,
            is_verified=user.is_verified,  # ✅ NEW
            last_login=user.last_login,  # ✅ NEW
            permissions=permissions,
            created_at=user.created_at,
            updated_at=user.updated_at,
        )
        
        return {
            "access_token": tokens["access_token"],
            "refresh_token": tokens["refresh_token"],
            "user": user_response
        }
    
    def login(self, email: str, password: str) -> dict:
        """Login user with permissions - updates last_login timestamp"""
        user = self.user_repo.get_by_email(email)
        if not user or not verify_password(password, user.password_hash):
            raise AuthenticationError()
        
        if not user.is_active:
            raise AuthenticationError()
        
        # ✅ CRITICAL FIX: For existing association-role users without association_id,
        # try to find or create an association and link it
        if user.role and user.role.value == "association" and not user.association_id:
            # Try to find association by email
            existing_assoc = self.db.query(Association).filter_by(email=user.email).first()
            if existing_assoc:
                user.association_id = existing_assoc.id
                logger.info(f"✅ Linked existing association to user {user.email}: {existing_assoc.id}")
            else:
                # Create new association if not found
                association = Association(
                    name=user.name or "Association",
                    email=user.email,
                    phone=user.phone,
                    address=user.location
                )
                self.db.add(association)
                self.db.flush()
                user.association_id = association.id
                logger.info(f"✅ Created and linked new association for user {user.email}: {association.id}")
            self.db.commit()
            self.db.refresh(user)
        
        # ✅ NEW: Update last_login timestamp
        self.user_repo.update(user.id, {"last_login": datetime.utcnow()})
        user.last_login = datetime.utcnow()  # Update local object for response
        
        role_value = user.get_role_value() or "benevole"
        logger.info(f"✅ User logged in: {email} as {role_value}")
        
        # Récupérer les permissions
        permissions = self.permission_service.get_user_permissions(user.id)
        
        # Générer les tokens
        tokens = self._generate_tokens(user.id, role_value)
        
        # Retourner le user avec permissions
        user_response = UserResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            phone=user.phone,
            location=user.location,
            region=user.region,  # ✅ NEW
            association_id=getattr(user, "association_id", None),
            role=role_value,
            avatar=user.avatar,
            is_active=user.is_active,
            is_verified=user.is_verified,  # ✅ NEW
            last_login=user.last_login,  # ✅ NEW
            permissions=permissions,
            created_at=user.created_at,
            updated_at=user.updated_at,
        )
        
        return {
            "access_token": tokens["access_token"],
            "refresh_token": tokens["refresh_token"],
            "user": user_response
        }
    
    def _generate_tokens(self, user_id: str, role: str) -> dict:
        """Generate tokens with user_id and role"""
        access_token = create_access_token({
            "sub": user_id,
            "role": role
        })
        refresh_token = create_refresh_token({
            "sub": user_id,
            "role": role
        })
        return {"access_token": access_token, "refresh_token": refresh_token}
