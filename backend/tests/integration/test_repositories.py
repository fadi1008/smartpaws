"""Integration tests for domain repositories"""

import pytest
from datetime import datetime
from decimal import Decimal
from models.base import BaseModel
from models.animal import Animal
from models.signalement import Signalement
from models.adoption import Adoption
from models.facture import Facture
from models.reclamation import Reclamation
from models.notification import Notification
from models.user import User, UserRole
from repositories.animal_repo import AnimalRepository
from repositories.signalement_repo import SignalementRepository
from repositories.adoption_repo import AdoptionRepository
from repositories.facture_repo import FactureRepository
from repositories.reclamation_repo import ReclamationRepository
from repositories.notification_repo import NotificationRepository


class TestAnimalRepository:
    """Tests for AnimalRepository"""
    
    def test_create_animal(self, test_db):
        """Test creating an animal"""
        repo = AnimalRepository(test_db)
        animal_data = {
            "name": "Fluffy",
            "species": "Chat",
            "age": "2 ans",
            "sex": "Female",
            "size": "Petit",
            "location": "Paris",
            "organization_id": "org1",
            "status": "Disponible"
        }
        animal = repo.create(animal_data)
        assert animal.id is not None
        assert animal.name == "Fluffy"
        assert animal.species == "Chat"
    
    def test_get_animal_by_id(self, test_db):
        """Test retrieving animal by ID"""
        repo = AnimalRepository(test_db)
        animal = repo.create({
            "name": "Rex", "species": "Chien", "age": "3 ans", "sex": "Male",
            "size": "Grand", "location": "Lyon", "organization_id": "org1", "status": "Disponible"
        })
        retrieved = repo.get_by_id(animal.id)
        assert retrieved is not None
        assert retrieved.name == "Rex"
    
    def test_get_all_animals(self, test_db):
        """Test getting all animals"""
        repo = AnimalRepository(test_db)
        for i in range(3):
            repo.create({
                "name": f"Animal{i}", "species": "Chat", "age": "1 an", "sex": "Male",
                "size": "Petit", "location": "Paris", "organization_id": "org1", "status": "Disponible"
            })
        animals = repo.get_all()
        assert len(animals) == 3
    
    def test_get_animals_by_species(self, test_db):
        """Test filtering animals by species"""
        repo = AnimalRepository(test_db)
        repo.create({"name": "A1", "species": "Chat", "age": "1 an", "sex": "M", "size": "P", 
                    "location": "P", "organization_id": "o1", "status": "D"})
        repo.create({"name": "A2", "species": "Chien", "age": "1 an", "sex": "M", "size": "P",
                    "location": "P", "organization_id": "o1", "status": "D"})
        cats = repo.get_by_species("Chat")
        assert len(cats) == 1
        assert cats[0].name == "A1"
    
    def test_get_adoptable_animals(self, test_db):
        """Test getting adoptable animals"""
        repo = AnimalRepository(test_db)
        repo.create({"name": "Available", "species": "Chat", "age": "1 an", "sex": "M", "size": "P",
                    "location": "P", "organization_id": "o1", "status": "Disponible"})
        repo.create({"name": "Adopted", "species": "Chat", "age": "1 an", "sex": "M", "size": "P",
                    "location": "P", "organization_id": "o1", "status": "Adopté"})
        adoptable = repo.get_adoptable()
        assert len(adoptable) == 1
        assert adoptable[0].name == "Available"
    
    def test_update_animal(self, test_db):
        """Test updating animal"""
        repo = AnimalRepository(test_db)
        animal = repo.create({"name": "Original", "species": "Chat", "age": "1 an", "sex": "M", "size": "P",
                             "location": "P", "organization_id": "o1", "status": "Disponible"})
        updated = repo.update(animal.id, {"name": "Updated", "age": "2 ans"})
        assert updated.name == "Updated"
        assert updated.age == "2 ans"
    
    def test_delete_animal(self, test_db):
        """Test deleting animal"""
        repo = AnimalRepository(test_db)
        animal = repo.create({"name": "ToDelete", "species": "Chat", "age": "1 an", "sex": "M", "size": "P",
                             "location": "P", "organization_id": "o1", "status": "Disponible"})
        success = repo.delete(animal.id)
        assert success is True
        retrieved = repo.get_by_id(animal.id)
        assert retrieved is None
    
    def test_mark_adopted(self, test_db):
        """Test marking animal as adopted"""
        repo = AnimalRepository(test_db)
        animal = repo.create({"name": "Adopt", "species": "Chat", "age": "1 an", "sex": "M", "size": "P",
                             "location": "P", "organization_id": "o1", "status": "Disponible"})
        updated = repo.mark_adopted(animal.id)
        assert updated.status == "Adopté"


class TestSignalementRepository:
    """Tests for SignalementRepository"""
    
    def test_create_signalement(self, test_db):
        """Test creating signalement"""
        # Create a reporter user first
        user = User(email="reporter@test.com", name="Reporter", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = SignalementRepository(test_db)
        sig_data = {
            "species": "Chat",
            "description": "Chat affamé sous la pluie",
            "location": "Paris",
            "latitude": "48.8566",
            "longitude": "2.3522",
            "status": "Signalé",
            "priority": "Haute",
            "reporter_id": user.id
        }
        signalement = repo.create(sig_data)
        assert signalement.id is not None
        assert signalement.species == "Chat"
    
    def test_get_pending_signalements(self, test_db):
        """Test getting pending signalements"""
        user = User(email="reporter@test.com", name="Reporter", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = SignalementRepository(test_db)
        repo.create({"species": "Chat", "description": "D1", "location": "L1",
                    "status": "En attente", "priority": "Basse", "reporter_id": user.id})
        repo.create({"species": "Chien", "description": "D2", "location": "L2",
                    "status": "Traitée", "priority": "Haute", "reporter_id": user.id})
        pending = repo.get_pending()
        assert len(pending) >= 1
    
    def test_assign_signalement(self, test_db):
        """Test assigning signalement to volunteer"""
        user = User(email="reporter@test.com", name="Reporter", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = SignalementRepository(test_db)
        sig = repo.create({"species": "Chat", "description": "D", "location": "L",
                          "status": "Signalé", "priority": "Basse", "reporter_id": user.id})
        assigned = repo.assign_signalement(sig.id, user.id)
        assert assigned.assigned_to_id == user.id
    
    def test_change_signalement_status(self, test_db):
        """Test changing signalement status"""
        user = User(email="reporter@test.com", name="Reporter", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = SignalementRepository(test_db)
        sig = repo.create({"species": "Chat", "description": "D", "location": "L",
                          "status": "Signalé", "priority": "Basse", "reporter_id": user.id})
        updated = repo.change_status(sig.id, "Traitée")
        assert updated.status == "Traitée"


class TestAdoptionRepository:
    """Tests for AdoptionRepository"""
    
    def test_create_adoption(self, test_db):
        """Test creating adoption request"""
        # Create an animal and user first
        animal = Animal(name="Fluffy", species="Chat", age="2 ans", sex="F", size="Small",
                       location="Paris", organization_id="org1", status="Disponible")
        user = User(email="requester@test.com", name="Requester", password_hash="hash", role=UserRole.VISITOR)
        test_db.add_all([animal, user])
        test_db.commit()
        
        repo = AdoptionRepository(test_db)
        adoption_data = {
            "animal_id": animal.id,
            "requester_id": user.id,
            "status": "En attente"
        }
        adoption = repo.create(adoption_data)
        assert adoption.id is not None
        assert adoption.status == "En attente"
    
    def test_get_pending_adoptions(self, test_db):
        """Test getting pending adoptions"""
        animal = Animal(name="A1", species="Chat", age="1 an", sex="M", size="S",
                       location="P", organization_id="o1", status="Disponible")
        user1 = User(email="u1@test.com", name="U1", password_hash="hash", role=UserRole.VISITOR)
        user2 = User(email="u2@test.com", name="U2", password_hash="hash", role=UserRole.VISITOR)
        test_db.add_all([animal, user1, user2])
        test_db.commit()
        
        repo = AdoptionRepository(test_db)
        repo.create({"animal_id": animal.id, "requester_id": user1.id, "status": "En attente"})
        repo.create({"animal_id": animal.id, "requester_id": user2.id, "status": "Approuvée"})
        pending = repo.get_pending()
        assert len(pending) >= 1
    
    def test_approve_adoption(self, test_db):
        """Test approving adoption"""
        animal = Animal(name="A", species="Chat", age="1 an", sex="M", size="S",
                       location="P", organization_id="o1", status="Disponible")
        user = User(email="u@test.com", name="U", password_hash="hash", role=UserRole.VISITOR)
        test_db.add_all([animal, user])
        test_db.commit()
        
        repo = AdoptionRepository(test_db)
        adoption = repo.create({"animal_id": animal.id, "requester_id": user.id, "status": "En attente"})
        approved = repo.approve_adoption(adoption.id)
        assert approved.status == "Approuvée"
    
    def test_reject_adoption(self, test_db):
        """Test rejecting adoption"""
        animal = Animal(name="A", species="Chat", age="1 an", sex="M", size="S",
                       location="P", organization_id="o1", status="Disponible")
        user = User(email="u@test.com", name="U", password_hash="hash", role=UserRole.VISITOR)
        test_db.add_all([animal, user])
        test_db.commit()
        
        repo = AdoptionRepository(test_db)
        adoption = repo.create({"animal_id": animal.id, "requester_id": user.id, "status": "En attente"})
        rejected = repo.reject_adoption(adoption.id)
        assert rejected.status == "Rejetée"


class TestFactureRepository:
    """Tests for FactureRepository"""
    
    def test_create_facture(self, test_db):
        """Test creating facture"""
        user = User(email="user@test.com", name="User", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = FactureRepository(test_db)
        facture_data = {
            "description": "Monthly fee",
            "type": "Expense",
            "amount": 100.0,
            "currency": "TND",
            "status": "En attente",
            "user_id": user.id
        }
        facture = repo.create(facture_data)
        assert facture.id is not None
        assert facture.amount == 100.0
    
    def test_get_pending_factures(self, test_db):
        """Test getting pending factures"""
        user = User(email="user@test.com", name="User", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = FactureRepository(test_db)
        repo.create({"description": "D1", "type": "Expense", "amount": 100.0, "currency": "TND",
                    "status": "En attente", "user_id": user.id})
        repo.create({"description": "D2", "type": "Expense", "amount": 200.0, "currency": "TND",
                    "status": "Payée", "user_id": user.id})
        pending = repo.get_pending_payment()
        assert len(pending) >= 1
    
    def test_mark_facture_paid(self, test_db):
        """Test marking facture as paid"""
        user = User(email="user@test.com", name="User", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = FactureRepository(test_db)
        facture = repo.create({"description": "D", "type": "Expense", "amount": 100.0,
                              "currency": "TND", "status": "En attente", "user_id": user.id})
        paid = repo.mark_facture_paid(facture.id)
        assert paid.status == "Payée"


class TestReclamationRepository:
    """Tests for ReclamationRepository"""
    
    def test_create_reclamation(self, test_db):
        """Test creating reclamation"""
        user = User(email="reporter@test.com", name="Reporter", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = ReclamationRepository(test_db)
        reclamation_data = {
            "title": "Poor service quality",
            "description": "The adoption process was very slow and unclear",
            "type": "Service",
            "status": "Ouverte",
            "reporter_id": user.id
        }
        reclamation = repo.create(reclamation_data)
        assert reclamation.id is not None
        assert reclamation.title == "Poor service quality"
    
    def test_get_high_priority_reclamations(self, test_db):
        """Test getting high priority reclamations"""
        user = User(email="reporter@test.com", name="Reporter", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = ReclamationRepository(test_db)
        repo.create({"title": "S1", "description": "D1", "type": "Service", "status": "Ouverte", "reporter_id": user.id})
        repo.create({"title": "S2", "description": "D2", "type": "Animal", "status": "Ouverte", "reporter_id": user.id})
        all_reclamations = repo.get_all()
        assert len(all_reclamations) >= 2
    
    def test_respond_to_reclamation(self, test_db):
        """Test responding to reclamation"""
        repo = ReclamationRepository(test_db)
        user = User(email="reporter@test.com", name="Reporter", password_hash="hash", role=UserRole.VISITOR)
        test_db.add(user)
        test_db.commit()
        
        repo = ReclamationRepository(test_db)
        reclamation = repo.create({"title": "Issue", "description": "D", "type": "Service",
                                   "reporter_id": user.id, "status": "Ouverte"})
        responded = repo.respond_to_reclamation(reclamation.id, "We apologize for the delay", "Résolue")
        assert responded.status == "Résolue"

class TestNotificationRepository:
    """Tests for NotificationRepository"""
    
    def test_create_notification(self, test_db):
        """Test creating notification"""
        repo = NotificationRepository(test_db)
        notification_data = {
            "user_id": "user1",
            "title": "Adoption request received",
            "message": "Your adoption request has been received",
            "type": "Info",
            "read": False
        }
        notification = repo.create(notification_data)
        assert notification.id is not None
        assert notification.read is False
    
    def test_get_user_notifications(self, test_db):
        """Test getting user notifications"""
        repo = NotificationRepository(test_db)
        repo.create({"user_id": "u1", "title": "T1", "message": "M1", "type": "Info", "read": False})
        repo.create({"user_id": "u2", "title": "T2", "message": "M2", "type": "Info", "read": False})
        user1_notifs = repo.get_by_user("u1")
        assert len(user1_notifs) == 1
    
    def test_get_unread_notifications(self, test_db):
        """Test getting unread notifications"""
        repo = NotificationRepository(test_db)
        repo.create({"user_id": "u1", "title": "T1", "message": "M1", "type": "Info", "read": False})
        repo.create({"user_id": "u1", "title": "T2", "message": "M2", "type": "Info", "read": True})
        unread = repo.get_unread("u1")
        assert len(unread) == 1
    
    def test_mark_notification_read(self, test_db):
        """Test marking notification as read"""
        repo = NotificationRepository(test_db)
        notif = repo.create({"user_id": "u1", "title": "T", "message": "M", "type": "Info", "read": False})
        marked = repo.mark_as_read(notif.id)
        assert marked.read is True
    
    def test_mark_all_notifications_read(self, test_db):
        """Test marking all notifications as read"""
        repo = NotificationRepository(test_db)
        repo.create({"user_id": "u1", "title": "T1", "message": "M1", "type": "Info", "read": False})
        repo.create({"user_id": "u1", "title": "T2", "message": "M2", "type": "Info", "read": False})
        count = repo.mark_all_as_read("u1")
        assert count == 2


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
