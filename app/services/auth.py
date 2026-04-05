from passlib.context import CryptContext
from sqlalchemy.orm import Session
from app.models import User
from app.schemas import SessionUser
from fastapi import Request, HTTPException

# Use a hashing scheme that supports long passwords safely.
# bcrypt is limited to 72 bytes, which can crash when users submit longer secrets.
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def authenticate_user(db: Session, username: str, password: str) -> User | None:
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(password, user.password_hash):
        return None
    return user


def get_current_user(request: Request) -> SessionUser:
    user_data = request.session.get("user")
    if not user_data:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return SessionUser(**user_data)


def require_roles(*roles):
    def checker(request: Request) -> SessionUser:
        user = get_current_user(request)
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account is inactive")
        return user
    return checker