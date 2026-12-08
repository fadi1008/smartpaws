"""Seed database with test users using raw SQL."""
import sys
from app.config.database import SessionLocal, init_db, engine
from app.core.security import hash_password
from uuid import uuid4
from datetime import datetime, timezone

def seed_test_users():
    """Create test users for development using raw SQL."""
    init_db()
    db = SessionLocal()
    
    try:
        now = datetime.now(timezone.utc)
        
        test_users = [
            {
                "id": str(uuid4()),
                "name": "Ahmed Adopter",
                "email": "adopter@smartpaws.tn",
                "password_hash": hash_password("Password123"),
                "phone": "+216 91 234 567",
                "location": "Tunis",
                "role": "benevole",  # Using benevole as it should be in enum
                "is_active": True,
            },
            {
                "id": str(uuid4()),
                "name": "Fatma Benevole",
                "email": "benevole@smartpaws.tn",
                "password_hash": hash_password("Password123"),
                "phone": "+216 92 345 678",
                "location": "Sousse",
                "role": "benevole",
                "is_active": True,
            },
            {
                "id": str(uuid4()),
                "name": "Association SPA",
                "email": "association@smartpaws.tn",
                "password_hash": hash_password("Association123"),
                "phone": "+216 71 123 456",
                "location": "Tunis",
                "role": "association",
                "is_active": True,
            },
            {
                "id": str(uuid4()),
                "name": "Admin SmartPaws",
                "email": "admin@smartpaws.tn",
                "password_hash": hash_password("Admin123456"),
                "phone": "+216 71 999 999",
                "location": "Tunis",
                "role": "admin",
                "is_active": True,
            },
        ]
        
        # Use raw SQL to bypass enum issues
        from sqlalchemy import text
        
        for user_data in test_users:
            # Check if user already exists
            result = db.execute(
                text("SELECT id FROM users WHERE email = :email"),
                {"email": user_data["email"]}
            )
            if result.fetchone():
                print(f"✓ User '{user_data['email']}' already exists")
            else:
                # Insert using raw SQL with role column (now safe with None-handling)
                db.execute(
                    text("""INSERT INTO users (id, name, email, phone, location, password_hash, role, is_active, created_at, updated_at)
                            VALUES (:id, :name, :email, :phone, :location, :password_hash, :role, :is_active, :created_at, :updated_at)"""),
                    {
                        "id": user_data["id"],
                        "name": user_data["name"],
                        "email": user_data["email"],
                        "phone": user_data["phone"],
                        "location": user_data["location"],
                        "password_hash": user_data["password_hash"],
                        "role": user_data["role"],
                        "is_active": user_data["is_active"],
                        "created_at": now,
                        "updated_at": now,
                    }
                )
                print(f"✓ Created user: {user_data['email']} (role: {user_data['role']})")
        
        db.commit()
        print("\n✅ Database seeding complete!\n")
        print("Test credentials for login:")
        print("  Email: adopter@smartpaws.tn | Password: Password123")
        print("  Email: benevole@smartpaws.tn | Password: Password123")
        print("  Email: association@smartpaws.tn | Password: Association123")
        print("  Email: admin@smartpaws.tn | Password: Admin123456")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error seeding database: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        db.close()

if __name__ == "__main__":
    seed_test_users()
