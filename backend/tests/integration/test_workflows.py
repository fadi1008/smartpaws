"""End-to-end workflow integration tests"""

import pytest
from datetime import datetime
from decimal import Decimal
from models.base import BaseModel
from models.user import User
from services.animal_service import AnimalService
from services.adoption_service import AdoptionService
from services.signalement_service import SignalementService
from services.notification_service import NotificationService
from services.facture_service import FactureService
from services.reclamation_service import ReclamationService
from schemas.animal import AnimalCreateRequest
from schemas.adoption import AdoptionCreateRequest
from schemas.signalement import SignalementCreateRequest
from schemas.notification import NotificationCreateRequest
from schemas.facture import FactureCreateRequest
from schemas.reclamation import ReclamationCreateRequest


class TestAdoptionWorkflow:
    """Test complete adoption workflow"""
    
    def test_full_adoption_process(self, test_db):
        """Test: User sees animal -> Requests adoption -> Gets approved -> Animal marked adopted"""
        
        # Step 1: Create animal
        animal_service = AnimalService(test_db)
        animal = animal_service.create_animal(AnimalCreateRequest(
            name="Minou", species="Chat", age="2 ans", sex="Female", size="Petit",
            description="Friendly tabby", location="Paris", organization_id="org1"
        ))
        assert animal.status == "Disponible"
        
        # Step 2: Initial animal view - get adoptable animals
        adoptable = animal_service.get_available_animals()
        assert len(adoptable) > 0
        assert any(a.id == animal.id for a in adoptable)
        
        # Step 3: User creates adoption request
        adoption_service = AdoptionService(test_db)
        adoption = adoption_service.create_adoption(AdoptionCreateRequest(
            user_id="user1", animal_id=animal.id,
            motivation="I have a safe home and family",
            reason="Love cats, want to adopt"
        ))
        assert adoption.status == "En attente"
        
        # Step 4: User receives notification that request was received
        notification_service = NotificationService(test_db)
        notification_service.create_notification(NotificationCreateRequest(
            user_id="user1", title="Adoption request received",
            message="Your adoption request has been received",
            type="Info"
        ))
        
        # Step 5: Admin approves adoption
        approved = adoption_service.approve_adoption(adoption.id, "Great match!")
        assert approved.status == "Approuvée"
        
        # Step 6: Send approval notification
        notification_service.create_notification(NotificationCreateRequest(
            user_id="user1", title="Adoption approved",
            message="Your adoption request has been approved!",
            type="Success"
        ))
        
        # Step 7: Mark animal as adopted
        adopted_animal = animal_service.mark_as_adopted(animal.id)
        assert adopted_animal.status == "Adopté"
        
        # Step 8: Verify animal no longer available
        adoptable_after = animal_service.get_available_animals()
        assert not any(a.id == animal.id for a in adoptable_after)
    
    def test_adoption_rejection_workflow(self, test_db):
        """Test: User requests adoption -> Gets rejected"""
        
        animal_service = AnimalService(test_db)
        animal = animal_service.create_animal(AnimalCreateRequest(
            name="Rex", species="Chien", age="3 ans", sex="Male", size="Grand",
            location="Lyon", organization_id="org1"
        ))
        
        adoption_service = AdoptionService(test_db)
        adoption = adoption_service.create_adoption(AdoptionCreateRequest(
            user_id="user2", animal_id=animal.id,
            motivation="Want a dog", reason="Love dogs"
        ))
        
        # Reject adoption
        rejected = adoption_service.reject_adoption(
            adoption.id,
            "Apartment too small for large dog"
        )
        assert rejected.status == "Rejetée"
        assert "small" in rejected.rejection_reason
        
        # Animal should still be available
        available = animal_service.get_available_animals()
        assert any(a.id == animal.id for a in available)


class TestSignalementWorkflow:
    """Test signalement (distress report) workflow"""
    
    def test_full_signalement_process(self, test_db):
        """Test: Report distressed animal -> Assign to volunteer -> Resolve"""
        
        signalement_service = SignalementService(test_db)
        notification_service = NotificationService(test_db)
        
        # Step 1: User reports distressed animal
        signalement = signalement_service.create_signalement(SignalementCreateRequest(
            title="Hungry cat in alley",
            description="Thin cat stuck in alley behind restaurant",
            location="Paris 13e", animal_type="Chat", severity="Haute",
            user_id="citizen1"
        ))
        assert signalement.status == "En attente"
        
        # Step 2: Admin assigns to volunteer
        assigned = signalement_service.assign_signalement(signalement.id, "volunteer1")
        assert assigned.assigned_to == "volunteer1"
        assert assigned.status == "Assignée"
        
        # Step 3: Notify volunteer
        notification_service.create_notification(NotificationCreateRequest(
            user_id="volunteer1",
            title="New assignment",
            message="You have been assigned a signalement",
            type="Alert"
        ))
        
        # Step 4: Volunteer marks as treated
        treated = signalement_service.mark_as_treated(signalement.id)
        assert treated.status == "Traitée"
        
        # Step 5: Notify citizen
        notification_service.create_notification(NotificationCreateRequest(
            user_id="citizen1",
            title="Signalement resolved",
            message="Your report has been resolved",
            type="Success"
        ))
    
    def test_signalement_filtering_by_severity(self, test_db):
        """Test filtering signalements by severity"""
        
        service = SignalementService(test_db)
        
        # Create signalements with different severity
        low = service.create_signalement(SignalementCreateRequest(
            title="Lost dog poster", description="Poster from dog owner",
            location="Paris", animal_type="Chien", severity="Basse", user_id="u1"
        ))
        
        high = service.create_signalement(SignalementCreateRequest(
            title="Animal abuse", description="Serious abuse situation",
            location="Paris", animal_type="Chien", severity="Haute", user_id="u2"
        ))
        
        # Get all and filter by severity
        all_sigs = service.list_signalements()
        high_priority = [s for s in all_sigs if s.severity == "Haute"]
        
        assert len(high_priority) >= 1
        assert any(s.id == high.id for s in high_priority)


class TestFactureWorkflow:
    """Test facture (invoice) workflow"""
    
    def test_facture_creation_and_payment(self, test_db):
        """Test: Create invoice -> Mark as paid -> Calculate total"""
        
        service = FactureService(test_db)
        
        # Step 1: Create invoice
        facture = service.create_facture(FactureCreateRequest(
            organization_id="org1", amount=Decimal("1000.00"),
            tva_rate=20.0, description="Monthly operational cost",
            invoice_number="INV-2024-001", due_date=datetime.now()
        ))
        assert facture.status == "En attente"
        assert facture.amount == Decimal("1000.00")
        
        # Step 2: Calculate total with TVA
        total = service.calculate_total(facture.id)
        # 1000 + (1000 * 20 / 100) = 1200
        assert total == Decimal("1200")
        
        # Step 3: Mark as paid
        paid = service.mark_as_paid(facture.id)
        assert paid.status == "Payée"
        
        # Step 4: Verify pending factures decreased
        pending = service.get_pending_factures()
        assert not any(f.id == facture.id for f in pending)
    
    def test_multiple_factures_tracking(self, test_db):
        """Test tracking multiple organization factures"""
        
        service = FactureService(test_db)
        
        # Create multiple factures
        for i in range(3):
            service.create_facture(FactureCreateRequest(
                organization_id="org1", amount=Decimal("100"),
                tva_rate=20, description=f"Fee {i}",
                invoice_number=f"INV-{i}", due_date=datetime.now()
            ))
        
        # Get org factures
        org_factures = service.get_organization_factures("org1")
        assert len(org_factures) == 3
        
        pending = service.get_pending_factures()
        assert len(pending) == 3


class TestReclamationWorkflow:
    """Test reclamation (complaint) workflow"""
    
    def test_full_reclamation_process(self, test_db):
        """Test: User submits complaint -> Admin responds -> Mark resolved"""
        
        service = ReclamationService(test_db)
        notification_service = NotificationService(test_db)
        
        # Step 1: User creates complaint
        reclamation = service.create_reclamation(ReclamationCreateRequest(
            user_id="user1", subject="Poor adoption experience",
            description="The process was slow and communication was unclear",
            category="Service", priority="Haute"
        ))
        assert reclamation.status == "En attente"
        
        # Step 2: Admin receives notification
        notification_service.create_notification(NotificationCreateRequest(
            user_id="admin",
            title="New high-priority complaint",
            message="A high-priority complaint has been submitted",
            type="Alert"
        ))
        
        # Step 3: Admin responds
        responded = service.respond_to_reclamation(
            reclamation.id,
            "We sincerely apologize for the poor experience. We are improving our processes."
        )
        assert responded.status == "Résolue"
        assert "apologize" in responded.response
        
        # Step 4: User notified of response
        notification_service.create_notification(NotificationCreateRequest(
            user_id="user1",
            title="Your complaint has been addressed",
            message="An admin has responded to your complaint",
            type="Info"
        ))
    
    def test_reclamation_priority_filtering(self, test_db):
        """Test filtering complaints by priority"""
        
        service = ReclamationService(test_db)
        
        # Create complaints with different priorities
        low = service.create_reclamation(ReclamationCreateRequest(
            user_id="u1", subject="Minor issue", description="Small complaint",
            category="Other", priority="Basse"
        ))
        
        high = service.create_reclamation(ReclamationCreateRequest(
            user_id="u2", subject="Major issue", description="Serious complaint",
            category="Service", priority="Haute"
        ))
        
        all_rec = service.list_reclamations()
        high_priority = [r for r in all_rec if r.priority == "Haute"]
        assert any(r.id == high.id for r in high_priority)


class TestNotificationWorkflow:
    """Test notification workflow"""
    
    def test_notification_lifecycle(self, test_db):
        """Test: Create -> Read -> Count unread"""
        
        service = NotificationService(test_db)
        
        # Step 1: Create multiple notifications
        n1 = service.create_notification(NotificationCreateRequest(
            user_id="user1", title="Info 1", message="Message 1", type="Info"
        ))
        n2 = service.create_notification(NotificationCreateRequest(
            user_id="user1", title="Alert 1", message="Message 2", type="Alert"
        ))
        
        # Step 2: Check unread count
        unread_count = service.get_unread_count("user1")
        assert unread_count == 2
        
        # Step 3: Mark one as read
        service.mark_as_read(n1.id)
        
        # Step 4: Verify count decreased
        unread_after = service.get_unread_count("user1")
        assert unread_after == 1
        
        # Step 5: Mark all as read
        marked = service.mark_all_as_read("user1")
        assert marked == 1  # One was already read
        
        # Step 6: Verify all read
        final_unread = service.get_unread_count("user1")
        assert final_unread == 0
    
    def test_bulk_notification_workflow(self, test_db):
        """Test sending notifications to multiple users"""
        
        service = NotificationService(test_db)
        
        # Send to multiple users
        count = service.send_bulk_notifications(
            user_ids=["u1", "u2", "u3"],
            title="System update",
            message="System will be down for maintenance",
            notification_type="Alert"
        )
        assert count == 3
        
        # Verify each user received notification
        u1_notifs = service.get_user_notifications("u1")
        assert len(u1_notifs[1]) >= 1  # Returns (unread_count, notifications)


class TestComplexWorkflow:
    """Test complex multi-service workflows"""
    
    def test_animal_adoption_with_notifications(self, test_db):
        """Test adoption workflow with notifications at each step"""
        
        animal_svc = AnimalService(test_db)
        adoption_svc = AdoptionService(test_db)
        notif_svc = NotificationService(test_db)
        
        # Create animal
        animal = animal_svc.create_animal(AnimalCreateRequest(
            name="Bella", species="Chat", age="1 an", sex="F",
            size="P", location="P", organization_id="o1"
        ))
        
        # User requests adoption
        adoption = adoption_svc.create_adoption(AdoptionCreateRequest(
            user_id="adopter", animal_id=animal.id,
            motivation="Good home", reason="Love cats"
        ))
        
        # Create notification for user
        notif1 = notif_svc.create_notification(NotificationCreateRequest(
            user_id="adopter", title="Received", message="Your request received", type="Info"
        ))
        
        # Approve adoption
        approved = adoption_svc.approve_adoption(adoption.id)
        
        # Create approval notification
        notif2 = notif_svc.create_notification(NotificationCreateRequest(
            user_id="adopter", title="Approved!", message="Your adoption approved", type="Success"
        ))
        
        # Mark animal adopted
        adopted = animal_svc.mark_as_adopted(animal.id)
        
        # Verify all steps completed
        assert adoption.id is not None
        assert adopted.status == "Adopté"
        
        # User should have 2 notifications
        unread, notifs = notif_svc.get_user_notifications("adopter")
        assert len(notifs) >= 2


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
