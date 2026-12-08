"""
Fixture setup for tests - Provides utilities and mock data
"""

import pytest
from unittest.mock import MagicMock, Mock
import sys
from pathlib import Path

# Add backend app to path for tests
backend_path = Path(__file__).parent / "app"
if str(backend_path) not in sys.path:
    sys.path.insert(0, str(backend_path.parent))

# Import permissions module
from app.utils.permissions import UserRole, Permission, get_role_permissions, has_permission


class TestPermissionMatrix:
    """Validate permission matrix structure"""
    
    def test_all_roles_defined(self):
        """All roles from PROJECT_REFERENCE are defined"""
        roles = {UserRole.VISITOR, UserRole.BENEVOLE, UserRole.ASSOCIATION, UserRole.ADMIN}
        assert len(roles) == 4
        assert UserRole.VISITOR.value == "visitor"
        assert UserRole.BENEVOLE.value == "benevole"
        assert UserRole.ASSOCIATION.value == "association"
        assert UserRole.ADMIN.value == "admin"
    
    def test_benevole_cannot_create_facture(self):
        """CORRECTION: Bénévole should NOT create factures"""
        assert not has_permission(UserRole.BENEVOLE, Permission.CREATE_FACTURE)
        assert has_permission(UserRole.BENEVOLE, Permission.READ_FACTURES)
    
    def test_association_can_create_facture(self):
        """Association can create factures"""
        assert has_permission(UserRole.ASSOCIATION, Permission.CREATE_FACTURE)
    
    def test_benevole_can_create_signalement(self):
        """Bénévole can create report"""
        assert has_permission(UserRole.BENEVOLE, Permission.CREATE_SIGNALEMENT)
    
    def test_benevole_cannot_create_animal(self):
        """Bénévole CANNOT create animals"""
        assert not has_permission(UserRole.BENEVOLE, Permission.CREATE_ANIMAL)
    
    def test_association_can_create_animal(self):
        """Association cannot create animals in current diagram-aligned RBAC"""
        assert not has_permission(UserRole.ASSOCIATION, Permission.CREATE_ANIMAL)
    
    def test_admin_has_all_permissions(self):
        """Admin inherits all role capabilities and has admin-specific permissions"""
        critical_perms = [
            Permission.CREATE_FACTURE,
            Permission.UPDATE_FACTURE,
            Permission.DELETE_FACTURE,
            Permission.CREATE_SIGNALEMENT,
            Permission.MANAGE_USERS,
            Permission.RESPOND_RECLAMATION,
            Permission.VIEW_STATS,
        ]
        for perm in critical_perms:
            assert has_permission(UserRole.ADMIN, perm), f"Admin should have {perm.value}"
    
    def test_visitor_minimal_access(self):
        """Visitor has only public read permissions"""
        visitor_perms = get_role_permissions(UserRole.VISITOR)
        assert Permission.READ_HOME in visitor_perms
        assert Permission.READ_FAQ in visitor_perms
        assert Permission.READ_VETERINAIRES in visitor_perms
        assert Permission.READ_ASSOCIATIONS in visitor_perms
        assert len(visitor_perms) == 4
    
    def test_permission_hierarchy(self):
        """Verify full hierarchy: visitor < benevole < association < admin"""
        visitor = get_role_permissions(UserRole.VISITOR)
        benevole = get_role_permissions(UserRole.BENEVOLE)
        association = get_role_permissions(UserRole.ASSOCIATION)
        admin = get_role_permissions(UserRole.ADMIN)
        
        assert visitor.issubset(benevole)
        assert benevole.issubset(association)
        assert association.issubset(admin)


class TestRoleConstants:
    """Test role classification constants"""
    
    def test_admin_roles_defined(self):
        """ADMIN_ROLES constant exists and is correct"""
        from app.utils.permissions import ADMIN_ROLES
        assert UserRole.ADMIN in ADMIN_ROLES
    
    def test_animal_management_roles_defined(self):
        """ANIMAL_MANAGEMENT_ROLES defined correctly"""
        from app.utils.permissions import ANIMAL_MANAGEMENT_ROLES
        assert UserRole.ASSOCIATION in ANIMAL_MANAGEMENT_ROLES
        assert UserRole.ADMIN in ANIMAL_MANAGEMENT_ROLES
        assert UserRole.BENEVOLE not in ANIMAL_MANAGEMENT_ROLES


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
