#!/usr/bin/env python3
"""Create an admin user.

Usage (from the backend folder):
    ADMIN_NAME="Admin" ADMIN_EMAIL="admin@example.com" ADMIN_PASSWORD="..." python create_admin.py
"""

import os
import sys
import uuid
from datetime import datetime, timezone

sys.path.insert(0, '.')

from app.core.security import hash_password
from app.config.database import SessionLocal
from app.models.user import User


def create_admin():
    name = os.getenv("ADMIN_NAME", "Admin")
    email = os.getenv("ADMIN_EMAIL")
    password = os.getenv("ADMIN_PASSWORD")
    if not email or not password:
        print("❌ Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables first.")
        return False

    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == email).first():
            print(f"❌ User with email '{email}' already exists!")
            return False

        now = datetime.now(timezone.utc)
        db.add(User(
            id=str(uuid.uuid4()),
            name=name,
            email=email,
            password_hash=hash_password(password),
            role="admin",
            is_active=True,
            created_at=now,
            updated_at=now,
        ))
        db.commit()
        print(f"✅ Admin user created: {email}")
        return True
    except Exception as e:
        print(f"❌ Error creating admin user: {e}")
        return False
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(0 if create_admin() else 1)
