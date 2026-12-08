"""
Tests for permission matrix validation
Validates permissions align with PROJECT_REFERENCE
"""

import pytest
from utils.permissions import (
    UserRole,
    Permission,
    get_role_permissions,
    has_permission,
    get_role_permissions_list,
)


class TestVisitorPermissions:
    """Visiteur (non-authentifié) - Lecture publique seulement"""
    
    def test_visitor_has_public_permissions(self):
        """Visiteur can read home and FAQ"""
        assert has_permission(UserRole.VISITOR, Permission.READ_HOME)
        assert has_permission(UserRole.VISITOR, Permission.READ_FAQ)
    
    def test_visitor_cannot_auth(self):
        """Visiteur cannot read animals"""
        assert not has_permission(UserRole.VISITOR, Permission.READ_ANIMALS)
    
    def test_visitor_permissions_count(self):
        """Visiteur has exactly 2 permissions"""
        perms = get_role_permissions(UserRole.VISITOR)
        assert len(perms) == 2


class TestBenevolePermissions:
    """Bénévole (utilisateur standard) - Défini dans PROJECT_REFERENCE"""
    
    def test_benevole_authentication(self):
        """Bénévole can read profile and manage notifications"""
        # Note: authentification is implicit via JWT
        assert has_permission(UserRole.BENEVOLE, Permission.READ_NOTIFICATIONS)
        assert has_permission(UserRole.BENEVOLE, Permission.UPDATE_NOTIFICATION)
    
    def test_benevole_signalements(self):
        """Bénévole can CREATE, READ, UPDATE signalements"""
        assert has_permission(UserRole.BENEVOLE, Permission.READ_SIGNALEMENTS)
        assert has_permission(UserRole.BENEVOLE, Permission.CREATE_SIGNALEMENT)
        assert has_permission(UserRole.BENEVOLE, Permission.UPDATE_SIGNALEMENT)
        assert has_permission(UserRole.BENEVOLE, Permission.ASSIGN_SIGNALEMENT)
    
    def test_benevole_adoption(self):
        """Bénévole can request adoption"""
        assert has_permission(UserRole.BENEVOLE, Permission.READ_ADOPTIONS)
        assert has_permission(UserRole.BENEVOLE, Permission.CREATE_ADOPTION_REQUEST)
        # Cannot approve/reject
        assert not has_permission(UserRole.BENEVOLE, Permission.APPROVE_ADOPTION)
    
    def test_benevole_factures(self):
        """
        Bénévole can only READ factures (not create) - PROJECT_REFERENCE
        Note: "Ajouter facture (frais engagés) ❌" means Bénévole CANNOT create
        Only Association can create factures
        """
        assert has_permission(UserRole.BENEVOLE, Permission.READ_FACTURES)
        # Cannot create/update/delete (Association manages)
        assert not has_permission(UserRole.BENEVOLE, Permission.CREATE_FACTURE)
        assert not has_permission(UserRole.BENEVOLE, Permission.UPDATE_FACTURE)
        assert not has_permission(UserRole.BENEVOLE, Permission.DELETE_FACTURE)
    
    def test_benevole_reclamations(self):
        """Bénévole can CREATE reclamations"""
        assert has_permission(UserRole.BENEVOLE, Permission.READ_RECLAMATIONS)
        assert has_permission(UserRole.BENEVOLE, Permission.CREATE_RECLAMATION)
    
    def test_benevole_cannot_manage_animals(self):
        """Bénévole cannot CREATE/UPDATE/DELETE animals"""
        assert not has_permission(UserRole.BENEVOLE, Permission.CREATE_ANIMAL)
        assert not has_permission(UserRole.BENEVOLE, Permission.UPDATE_ANIMAL)
        assert not has_permission(UserRole.BENEVOLE, Permission.DELETE_ANIMAL)
    
    def test_benevole_cannot_manage_users(self):
        """Bénévole cannot manage users"""
        assert not has_permission(UserRole.BENEVOLE, Permission.MANAGE_USERS)
    
    def test_benevole_permissions_count(self):
        """Bénévole has 14 permissions"""
        perms = get_role_permissions(UserRole.BENEVOLE)
        assert len(perms) == 14, f"Expected 14, got {len(perms)}: {[p.value for p in perms]}"


class TestAssociationPermissions:
    """Association (refuge) - Bénévole + animal management + adoption validation"""
    
    def test_association_has_all_benevole_permissions(self):
        """Association inherits all Bénévole permissions"""
        benevole_perms = get_role_permissions(UserRole.BENEVOLE)
        association_perms = get_role_permissions(UserRole.ASSOCIATION)
        assert benevole_perms.issubset(association_perms)
    
    def test_association_animal_management(self):
        """Association can CREATE/UPDATE/DELETE animals"""
        assert has_permission(UserRole.ASSOCIATION, Permission.CREATE_ANIMAL)
        assert has_permission(UserRole.ASSOCIATION, Permission.UPDATE_ANIMAL)
        assert has_permission(UserRole.ASSOCIATION, Permission.DELETE_ANIMAL)
    
    def test_association_adoption_management(self):
        """Association can APPROVE/REJECT adoptions"""
        assert has_permission(UserRole.ASSOCIATION, Permission.APPROVE_ADOPTION)
        assert has_permission(UserRole.ASSOCIATION, Permission.REJECT_ADOPTION)
        assert has_permission(UserRole.ASSOCIATION, Permission.UPDATE_ADOPTION_STATUS)
    
    def test_association_facture_management(self):
        """Association can CREATE/UPDATE/DELETE factures (vétérinaire)"""
        assert has_permission(UserRole.ASSOCIATION, Permission.CREATE_FACTURE)
        assert has_permission(UserRole.ASSOCIATION, Permission.UPDATE_FACTURE)
        assert has_permission(UserRole.ASSOCIATION, Permission.DELETE_FACTURE)
    
    def test_association_cannot_manage_users(self):
        """Association cannot manage users"""
        assert not has_permission(UserRole.ASSOCIATION, Permission.MANAGE_USERS)
    
    def test_association_permissions_count(self):
        """Association has 22 permissions"""
        perms = get_role_permissions(UserRole.ASSOCIATION)
        assert len(perms) == 22, f"Expected 22, got {len(perms)}"


class TestAdminPermissions:
    """Admin (administrateur) - All permissions"""
    
    def test_admin_has_all_permissions(self):
        """Admin has MANAGE_ALL shortcut"""
        perms = get_role_permissions(UserRole.ADMIN)
        # Admin should have ALL permissions (40+)
        assert Permission.MANAGE_ALL in perms
    
    def test_admin_can_manage_users(self):
        """Admin can manage users"""
        assert has_permission(UserRole.ADMIN, Permission.MANAGE_USERS)
    
    def test_admin_can_view_stats(self):
        """Admin can view stats"""
        assert has_permission(UserRole.ADMIN, Permission.VIEW_STATS)
    
    def test_admin_can_delete_signalements(self):
        """Admin can delete signalements"""
        assert has_permission(UserRole.ADMIN, Permission.DELETE_SIGNALEMENT)
    
    def test_admin_can_do_everything(self):
        """Admin can do everything - sample of permissions"""
        critical_permissions = [
            Permission.CREATE_ANIMAL,
            Permission.APPROVE_ADOPTION,
            Permission.MANAGE_USERS,
            Permission.VIEW_STATS,
            Permission.DELETE_ANIMAL,
        ]
        for perm in critical_permissions:
            assert has_permission(UserRole.ADMIN, perm), f"Admin should have {perm.value}"


class TestPermissionsList:
    """Test get_role_permissions_list (for API responses)"""
    
    def test_visitor_permissions_list(self):
        """Visitor permissions returned as sorted list"""
        perms = get_role_permissions_list(UserRole.VISITOR)
        assert isinstance(perms, list)
        assert len(perms) == 2
        assert "read_faq" in perms
        assert "read_home" in perms
    
    def test_benevole_permissions_list(self):
        """Bénévole permissions - facture read only"""
        perms = get_role_permissions_list(UserRole.BENEVOLE)
        assert isinstance(perms, list)
        assert "read_factures" in perms, "Bénévole can read factures"
        assert "create_facture" not in perms, "Bénévole CANNOT create factures"
        assert "create_signalement" in perms
        assert len(perms) == 14
    
    def test_permissions_list_is_sorted(self):
        """Permissions list is sorted alphabetically"""
        perms = get_role_permissions_list(UserRole.BENEVOLE)
        assert perms == sorted(perms)


class TestPermissionHierarchy:
    """Test permission hierarchy (visitor < benevole < association < admin)"""
    
    def test_hierarchy_is_additive(self):
        """Each role includes all permissions of lower role"""
        visitor_perms = get_role_permissions(UserRole.VISITOR)
        benevole_perms = get_role_permissions(UserRole.BENEVOLE)
        association_perms = get_role_permissions(UserRole.ASSOCIATION)
        admin_perms = get_role_permissions(UserRole.ADMIN)
        
        # Check hierarchy
        assert visitor_perms.issubset(benevole_perms)
        assert benevole_perms.issubset(association_perms)
        assert association_perms.issubset(admin_perms)
    
    def test_visitor_is_minimal(self):
        """Visitor has minimal permissions (public read only)"""
        visitor_perms = get_role_permissions(UserRole.VISITOR)
        assert visitor_perms == {Permission.READ_HOME, Permission.READ_FAQ}


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
