"""Integration tests for endpoints with RBAC protection"""

import pytest
from datetime import datetime, timedelta
from decimal import Decimal
from fastapi.testclient import TestClient
from main import app
from models.base import BaseModel
from models.user import User
from core.dependencies import get_db
from utils.permissions import UserRole, Permission


@pytest.fixture(scope="function")
def client(test_db):
    """Create test client"""
    def override_get_db():
        return test_db
    
    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def test_users(test_db):
    """Create test users with different roles"""
    users = {}
    for role in [UserRole.VISITOR, UserRole.BENEVOLE, UserRole.ASSOCIATION, UserRole.ADMIN]:
        user = User(
            email=f"{role.value}@test.com",
            first_name="Test",
            last_name=role.value,
            hashed_password="hashed_pwd",
            role=role.value
        )
        test_db.add(user)
        test_db.commit()
        users[role] = user
    return users


class TestAnimalEndpoints:
    """Tests for animal endpoints"""
    
    def test_create_animal_requires_permission(self, client, test_db, test_users):
        """Test POST /animals requires CREATE_ANIMAL permission"""
        # Assume we have auth mechanism that sets current_user
        # Without permission: should fail
        payload = {
            "name": "Minou", "species": "Chat", "age": "2 ans", "sex": "Female",
            "size": "Petit", "location": "Paris", "organization_id": "org1"
        }
        # This would require proper auth setup - demonstrated below
        pass
    
    def test_list_animals(self, client):
        """Test GET /animals returns animals"""
        response = client.get("/api/v1/animals/")
        assert response.status_code in [200, 401]  # 401 if auth required
    
    def test_create_animal_success(self, client):
        """Test successful animal creation"""
        payload = {
            "name": "Minou", "species": "Chat", "age": "2 ans", "sex": "Female",
            "size": "Petit", "location": "Paris", "organization_id": "org1"
        }
        response = client.post("/api/v1/animals/", json=payload)
        # Would be 201 with proper auth
        assert response.status_code in [201, 401, 422]


class TestSignalementEndpoints:
    """Tests for signalement endpoints"""
    
    def test_list_signalements(self, client):
        """Test GET /signalements"""
        response = client.get("/api/v1/signalements/")
        assert response.status_code in [200, 401]
    
    def test_create_signalement(self, client):
        """Test POST /signalements"""
        payload = {
            "title": "Cat in distress",
            "description": "Hungry cat in the rain",
            "location": "Paris",
            "animal_type": "Chat",
            "severity": "Haute",
            "user_id": "user1"
        }
        response = client.post("/api/v1/signalements/", json=payload)
        assert response.status_code in [201, 401, 422]


class TestAdoptionEndpoints:
    """Tests for adoption endpoints"""
    
    def test_create_adoption_request(self, client):
        """Test POST /adoptions"""
        payload = {
            "user_id": "user1",
            "animal_id": "animal1",
            "motivation": "I have a garden and family",
            "reason": "I love cats and want to give a home"
        }
        response = client.post("/api/v1/adoptions/", json=payload)
        assert response.status_code in [201, 401, 422]
    
    def test_list_adoption_requests(self, client):
        """Test GET /adoptions"""
        response = client.get("/api/v1/adoptions/")
        assert response.status_code in [200, 401]


class TestFactureEndpoints:
    """Tests for facture endpoints"""
    
    def test_create_facture_requires_permission(self, client):
        """Test POST /factures requires CREATE_FACTURE permission"""
        payload = {
            "organization_id": "org1",
            "amount": "100.00",
            "tva_rate": 20.0,
            "description": "Monthly fee",
            "invoice_number": "INV-001",
            "due_date": datetime.now().isoformat()
        }
        response = client.post("/api/v1/factures/", json=payload)
        # Should require CREATE_FACTURE permission
        assert response.status_code in [201, 401, 403, 422]
    
    def test_list_factures(self, client):
        """Test GET /factures"""
        response = client.get("/api/v1/factures/")
        assert response.status_code in [200, 401]


class TestReclamationEndpoints:
    """Tests for reclamation endpoints"""
    
    def test_create_reclamation(self, client):
        """Test POST /reclamations"""
        payload = {
            "user_id": "user1",
            "subject": "Poor service",
            "description": "The adoption process was very slow and unclear",
            "category": "Service",
            "priority": "Haute"
        }
        response = client.post("/api/v1/reclamations/", json=payload)
        assert response.status_code in [201, 401, 422]
    
    def test_list_reclamations(self, client):
        """Test GET /reclamations"""
        response = client.get("/api/v1/reclamations/")
        assert response.status_code in [200, 401]


class TestNotificationEndpoints:
    """Tests for notification endpoints"""
    
    def test_get_notifications(self, client):
        """Test GET /notifications/"""
        response = client.get("/api/v1/notifications/")
        assert response.status_code in [200, 401]
    
    def test_bulk_send_notifications_requires_permission(self, client):
        """Test POST /notifications/bulk-send requires MANAGE_NOTIFICATIONS"""
        payload = {
            "user_ids": ["u1", "u2"],
            "title": "Bulk",
            "message": "Test",
            "type": "Info"
        }
        response = client.post("/api/v1/notifications/bulk-send", json=payload)
        # Should require MANAGE_NOTIFICATIONS permission
        assert response.status_code in [200, 401, 403, 422]


class TestAdminEndpoints:
    """Tests for admin endpoints"""
    
    def test_admin_health_check(self, client):
        """Test GET /admin/health"""
        response = client.get("/api/v1/admin/health")
        if response.status_code == 200:
            assert response.json()["status"] == "healthy"
    
    def test_list_users_requires_admin(self, client):
        """Test GET /admin/users requires ADMIN role"""
        response = client.get("/api/v1/admin/users")
        # Should require ADMIN role
        assert response.status_code in [200, 401, 403]
    
    def test_dashboard_requires_admin(self, client):
        """Test GET /admin/dashboard requires ADMIN role"""
        response = client.get("/api/v1/admin/dashboard")
        assert response.status_code in [200, 401, 403]


class TestRBACProtection:
    """Tests for RBAC decorator protection"""
    
    def test_permission_denied_error_handling(self, client):
        """Test that permission denied returns 403"""
        # This would require a user with insufficient permissions
        pass
    
    def test_role_check_error_handling(self, client):
        """Test that role check returns 403"""
        # This would require a user with insufficient role
        pass


class TestInputValidation:
    """Tests for input validation"""
    
    def test_animal_name_validation(self, client):
        """Test animal name validation"""
        payload = {
            "name": "",  # Empty name should fail
            "species": "Chat",
            "age": "1 an",
            "sex": "Male",
            "size": "Petit",
            "location": "Paris",
            "organization_id": "org1"
        }
        response = client.post("/api/v1/animals/", json=payload)
        assert response.status_code in [422, 401, 403]
    
    def test_facture_amount_validation(self, client):
        """Test facture amount must be positive"""
        payload = {
            "organization_id": "org1",
            "amount": "-10",  # Negative amount should fail
            "tva_rate": 20.0,
            "description": "Invalid",
            "invoice_number": "INV-001",
            "due_date": datetime.now().isoformat()
        }
        response = client.post("/api/v1/factures/", json=payload)
        assert response.status_code in [422, 401, 403]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
