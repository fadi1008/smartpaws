"""Seed database with test animals."""
from app.config.database import SessionLocal, init_db
from app.models.animal import Animal
from uuid import uuid4
from datetime import datetime, timezone
from sqlalchemy import text

def seed_test_animals():
    """Create test animals for development."""
    init_db()
    db = SessionLocal()
    
    try:
        now = datetime.now(timezone.utc)
        
        # Get a creator user (benevole or association)
        creator_result = db.execute(
            text("SELECT id FROM users WHERE role IN ('benevole', 'association') LIMIT 1")
        )
        creator_row = creator_result.fetchone()
        
        if not creator_row:
            print("❌ Aucun utilisateur benevole ou association trouvé. Créez d'abord des utilisateurs.")
            return
        
        creator_id = creator_row[0]
        print(f"✓ Créateur d'animaux trouvé: {creator_id}")
        
        test_animals = [
            {
                "id": str(uuid4()),
                "name": "Max",
                "species": "Chien",
                "age": "3 ans",
                "sex": "Male",
                "size": "Moyen",
                "location": "Tunis",
                "city": "Tunis",
                "breed": "Berger Allemand",
                "behavior": "Amical, énergique",
                "description": "Un chien adorable et joueur, parfait pour une famille active",
                "status": "Disponible",
                "vaccinated": True,
                "sterilized": True,
                "health_status": "Bon",
                "organization_id": str(uuid4()),
                "creator_id": creator_id,
            },
            {
                "id": str(uuid4()),
                "name": "Luna",
                "species": "Chat",
                "age": "2 ans",
                "sex": "Female",
                "size": "Petit",
                "location": "Sousse",
                "city": "Sousse",
                "breed": "Persan",
                "behavior": "Calme, câline",
                "description": "Un chat doux et calme, idéal pour un appartement",
                "status": "Disponible",
                "vaccinated": True,
                "sterilized": True,
                "health_status": "Bon",
                "organization_id": str(uuid4()),
                "creator_id": creator_id,
            },
            {
                "id": str(uuid4()),
                "name": "Buddy",
                "species": "Chien",
                "age": "5 ans",
                "sex": "Male",
                "size": "Grand",
                "location": "Ariana",
                "city": "Ariana",
                "breed": "Labrador",
                "behavior": "Sociable, gentil",
                "description": "Un grand chien affectueux et patient avec les enfants",
                "status": "Disponible",
                "vaccinated": True,
                "sterilized": False,
                "health_status": "Bon",
                "organization_id": str(uuid4()),
                "creator_id": creator_id,
            },
            {
                "id": str(uuid4()),
                "name": "Whiskers",
                "species": "Chat",
                "age": "1 an",
                "sex": "Male",
                "size": "Petit",
                "location": "Ben Arous",
                "city": "Ben Arous",
                "breed": "Tigré",
                "behavior": "Joueur, curieux",
                "description": "Un jeune chat plein d'énergie et très joueur",
                "status": "Disponible",
                "vaccinated": True,
                "sterilized": False,
                "health_status": "Bon",
                "organization_id": str(uuid4()),
                "creator_id": creator_id,
            },
            {
                "id": str(uuid4()),
                "name": "Rex",
                "species": "Chien",
                "age": "4 ans",
                "sex": "Male",
                "size": "Moyen",
                "location": "Sfax",
                "city": "Sfax",
                "breed": "Boxer",
                "behavior": "Énergique, protecteur",
                "description": "Un chien courageux et loyal, excellent gardien",
                "status": "Disponible",
                "vaccinated": True,
                "sterilized": True,
                "health_status": "Bon",
                "organization_id": str(uuid4()),
                "creator_id": creator_id,
            },
        ]
        
        for animal_data in test_animals:
            # Check if animal already exists
            result = db.execute(
                text("SELECT id FROM animals WHERE name = :name AND creator_id = :creator_id"),
                {"name": animal_data["name"], "creator_id": animal_data["creator_id"]}
            )
            if result.fetchone():
                print(f"✓ Animal '{animal_data['name']}' already exists")
            else:
                # Insert using raw SQL
                db.execute(
                    text("""INSERT INTO animals 
                            (id, name, species, age, sex, size, location, city, breed, behavior, 
                             description, status, vaccinated, sterilized, health_status, 
                             organization_id, creator_id, created_at, updated_at)
                            VALUES 
                            (:id, :name, :species, :age, :sex, :size, :location, :city, :breed, 
                             :behavior, :description, :status, :vaccinated, :sterilized, 
                             :health_status, :organization_id, :creator_id, :created_at, :updated_at)"""),
                    {
                        "id": animal_data["id"],
                        "name": animal_data["name"],
                        "species": animal_data["species"],
                        "age": animal_data["age"],
                        "sex": animal_data["sex"],
                        "size": animal_data["size"],
                        "location": animal_data["location"],
                        "city": animal_data["city"],
                        "breed": animal_data["breed"],
                        "behavior": animal_data["behavior"],
                        "description": animal_data["description"],
                        "status": animal_data["status"],
                        "vaccinated": animal_data["vaccinated"],
                        "sterilized": animal_data["sterilized"],
                        "health_status": animal_data["health_status"],
                        "organization_id": animal_data["organization_id"],
                        "creator_id": animal_data["creator_id"],
                        "created_at": now,
                        "updated_at": now,
                    }
                )
                print(f"✓ Created animal: {animal_data['name']} ({animal_data['species']})")
        
        db.commit()
        print("\n✅ Animal seeding complete!")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error seeding animals: {e}")
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    seed_test_animals()
