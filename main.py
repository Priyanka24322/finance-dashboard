from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from starlette.middleware.sessions import SessionMiddleware
from app.database import engine, Base
from app.routers import auth, users, records, dashboard
from app.models import User, FinancialRecord  # noqa: F401 - ensure models are registered
from app.services.auth import hash_password
from app.database import SessionLocal
from app.models import RoleEnum
import os

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Finance Dashboard API")

app.add_middleware(SessionMiddleware, secret_key="finance-dashboard-secret-key-2024")

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(records.router)
app.include_router(dashboard.router)

app.mount("/static", StaticFiles(directory="static"), name="static")


@app.on_event("startup")
def seed_admin():
    """Create default admin user if none exists."""
    db = SessionLocal()
    try:
        if not db.query(User).filter(User.username == "admin").first():
            admin = User(
                username="admin",
                password_hash=hash_password("admin123"),
                role=RoleEnum.admin,
                is_active=True,
            )
            db.add(admin)
            db.commit()
            print("✅ Default admin created: username=admin, password=admin123")
    finally:
        db.close()


@app.get("/")
def serve_frontend():
    return FileResponse("static/index.html")