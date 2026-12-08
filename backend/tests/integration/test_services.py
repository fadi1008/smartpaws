"""Integration tests for domain services"""

import pytest
from datetime import datetime
from decimal import Decimal
from models.base import BaseModel
from models.user import User
from services.animal_service import AnimalService
from services.signalement_service import SignalementService
from services.adoption_service import AdoptionService
from services.facture_service import FactureService
from services.reclamation_service import ReclamationService
from services.notification_service import NotificationService
from schemas.animal import AnimalCreateRequest, AnimalUpdateRequest
from schemas.signalement import SignalementCreateRequest, SignalementUpdateRequest
from schemas.adoption import AdoptionCreateRequest, AdoptionApproveRequest, AdoptionRejectRequest
from schemas.facture import FactureCreateRequest, FactureUpdateRequest
from schemas.reclamation import ReclamationCreateRequest, ReclamationRespondRequest
from schemas.notification import NotificationCreateRequest, NotificationUpdateRequest


class TestAnimalService:
    """Tests for AnimalService"""
    
    def test_create_animal_service(self, test_db):
        """Test creating animal via service"""
        service = AnimalService(test_db)
        request = AnimalCreateRequest(
            name="Minou", species="Chat", age="2 ans", sex="Female", size="Petit",
            description="Friendly cat", location="Paris", organization_id="org1"
        )
        response = service.create_animal(request)
        assert response.name == "Minou"
        assert response.status == "Disponible"
    
    def test_get_available_animals(self, test_db):
        """Test getting available animals"""
        service = AnimalService(test_db)
        req1 = AnimalCreateRequest(
            name="Available", species="Chat", age="1 an", sex="M", size="P",
            location="P", organization_id="o1"
        )
        service.create_animal(req1)
        
        available = service.get_available_animals()
        assert len(available) > 0
    
    def test_update_animal_service(self, test_db):
        """Test updating animal via service"""
        service = AnimalService(test_db)
        created = service.create_animal(AnimalCreateRequest(
            name="Original", species="Chat", age="1 an", sex="M", size="P",
            location="P", organization_id="o1"
        ))
        
        update = AnimalUpdateRequest(name="Updated", age="2 ans")
        updated = service.update_animal(created.id, update)
        assert updated.name == "Updated"
    
    def test_animals_by_species(self, test_db):
        """Test filtering by species"""
        service = AnimalService(test_db)
        service.create_animal(AnimalCreateRequest(
            name="Minou", species="Chat", age="1 an", sex="M", size="P",
            location="P", organization_id="o1"
        ))
        service.create_animal(AnimalCreateRequest(
            name="Rex", species="Chien", age="1 an", sex="M", size="G",
            location="P", organization_id="o1"
        ))
        
        cats = service.get_animals_by_species("Chat")
        assert len(cats) == 1
        assert cats[0].name == "Minou"


class TestSignalementService:
    """Tests for SignalementService"""
    
    def test_create_signalement_service(self, test_db):
        """Test creating signalement via service"""
        service = SignalementService(test_db)
        request = SignalementCreateRequest(
            title="Chat affamé", description="Chat affamé sous la pluie",
            location="Paris", animal_type="Chat", severity="Haute", user_id="user1"
        )
        response = service.create_signalement(request)
        assert response.title == "Chat affamé"
        assert response.status == "En attente"
    
    def test_assign_signalement_service(self, test_db):
        """Test assigning signalement"""
        service = SignalementService(test_db)
        sig = service.create_signalement(SignalementCreateRequest(
            title="T", description="D", location="L", animal_type="C",
            severity="B", user_id="u1"
        ))
        
        assigned = service.assign_signalement(sig.id, "vol1")
        assert assigned.assigned_to == "vol1"
        assert assigned.status == "Assignée"
    
    def test_mark_signalement_treated(self, test_db):
        """Test marking signalement as treated"""
        service = SignalementService(test_db)
        sig = service.create_signalement(SignalementCreateRequest(
            title="T", description="D", location="L", animal_type="C",
            severity="B", user_id="u1"
        ))
        
        treated = service.mark_as_treated(sig.id)
        assert treated.status == "Traitée"


class TestAdoptionService:
    """Tests for AdoptionService"""
    
    def test_create_adoption_service(self, test_db):
        """Test creating adoption via service"""
        service = AdoptionService(test_db)
        request = AdoptionCreateRequest(
            user_id="user1", animal_id="animal1",
            motivation="I have a garden", reason="I love cats"
        )
        response = service.create_adoption(request)
        assert response.status == "En attente"
        assert response.user_id == "user1"
    
    def test_approve_adoption_service(self, test_db):
        """Test approving adoption"""
        service = AdoptionService(test_db)
        adoption = service.create_adoption(AdoptionCreateRequest(
            user_id="u1", animal_id="a1", motivation="M", reason="R"
        ))
        
        approved = service.approve_adoption(adoption.id, "Great match")
        assert approved.status == "Approuvée"
        assert approved.approval_notes == "Great match"
    
    def test_reject_adoption_service(self, test_db):
        """Test rejecting adoption"""
        service = AdoptionService(test_db)
        adoption = service.create_adoption(AdoptionCreateRequest(
            user_id="u1", animal_id="a1", motivation="M", reason="R"
        ))
        
        rejected = service.reject_adoption(adoption.id, "Unsuitable environment")
        assert rejected.status == "Rejetée"
        assert "Unsuitable" in rejected.rejection_reason


class TestFactureService:
    """Tests for FactureService"""
    
    def test_create_facture_service(self, test_db):
        """Test creating facture via service"""
        service = FactureService(test_db)
        request = FactureCreateRequest(
            organization_id="org1", amount=Decimal("100.00"),
            tva_rate=20.0, description="Monthly fee", invoice_number="INV-001",
            due_date=datetime.now()
        )
        response = service.create_facture(request)
        assert response.amount == Decimal("100.00")
        assert response.status == "En attente"
    
    def test_calculate_total_with_tva(self, test_db):
        """Test calculating facture total with TVA"""
        service = FactureService(test_db)
        facture = service.create_facture(FactureCreateRequest(
            organization_id="o1", amount=Decimal("100"),
            tva_rate=20.0, description="D", invoice_number="I",
            due_date=datetime.now()
        ))
        
        total = service.calculate_total(facture.id)
        # 100 + (100 * 20 / 100) = 120
        assert total == Decimal("120")
    
    def test_mark_facture_paid(self, test_db):
        """Test marking facture as paid"""
        service = FactureService(test_db)
        facture = service.create_facture(FactureCreateRequest(
            organization_id="o1", amount=Decimal("100"),
            tva_rate=20, description="D", invoice_number="I",
            due_date=datetime.now()
        ))
        
        paid = service.mark_as_paid(facture.id)
        assert paid.status == "Payée"


class TestReclamationService:
    """Tests for ReclamationService"""
    
    def test_create_reclamation_service(self, test_db):
        """Test creating reclamation via service"""
        service = ReclamationService(test_db)
        request = ReclamationCreateRequest(
            user_id="user1", subject="Bad service", description="Very slow process",
            category="Service", priority="Haute"
        )
        response = service.create_reclamation(request)
        assert response.subject == "Bad service"
        assert response.status == "En attente"
    
    def test_respond_to_reclamation(self, test_db):
        """Test responding to reclamation"""
        service = ReclamationService(test_db)
        reclamation = service.create_reclamation(ReclamationCreateRequest(
            user_id="u1", subject="S", description="D",
            category="Service", priority="N"
        ))
        
        responded = service.respond_to_reclamation(reclamation.id, "We're sorry")
        assert responded.status == "Résolue"
        assert "sorry" in responded.response
    
    def test_mark_reclamation_resolved(self, test_db):
        """Test marking reclamation as resolved"""
        service = ReclamationService(test_db)
        reclamation = service.create_reclamation(ReclamationCreateRequest(
            user_id="u1", subject="S", description="D",
            category="Service", priority="N"
        ))
        
        resolved = service.mark_as_resolved(reclamation.id)
        assert resolved.status == "Résolue"


class TestNotificationService:
    """Tests for NotificationService"""
    
    def test_create_notification_service(self, test_db):
        """Test creating notification via service"""
        service = NotificationService(test_db)
        request = NotificationCreateRequest(
            user_id="user1", title="Info", message="Your request received", type="Info"
        )
        response = service.create_notification(request)
        assert response.title == "Info"
        assert response.read is False
    
    def test_get_user_notifications(self, test_db):
        """Test getting user notifications"""
        service = NotificationService(test_db)
        service.create_notification(NotificationCreateRequest(
            user_id="u1", title="T1", message="M1", type="Info"
        ))
        service.create_notification(NotificationCreateRequest(
            user_id="u1", title="T2", message="M2", type="Info"
        ))
        
        unread_count, notifs = service.get_user_notifications("u1")
        assert len(notifs) == 2
    
    def test_mark_notification_read(self, test_db):
        """Test marking notification as read"""
        service = NotificationService(test_db)
        notif = service.create_notification(NotificationCreateRequest(
            user_id="u1", title="T", message="M", type="Info"
        ))
        
        marked = service.mark_as_read(notif.id)
        assert marked.read is True
    
    def test_bulk_notifications(self, test_db):
        """Test sending bulk notifications"""
        service = NotificationService(test_db)
        count = service.send_bulk_notifications(
            user_ids=["u1", "u2", "u3"],
            title="Bulk", message="Test bulk", notification_type="Info"
        )
        assert count == 3


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
