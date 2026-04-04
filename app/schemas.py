from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime
from app.models import RoleEnum, TypeEnum


# --- Auth ---
class LoginRequest(BaseModel):
    username: str
    password: str


# --- User ---
class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=4)
    role: RoleEnum = RoleEnum.viewer


class UserUpdate(BaseModel):
    role: Optional[RoleEnum] = None
    is_active: Optional[bool] = None


class UserOut(BaseModel):
    id: int
    username: str
    role: RoleEnum
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# --- Financial Record ---
class RecordCreate(BaseModel):
    amount: float = Field(..., gt=0)
    type: TypeEnum
    category: str = Field(..., min_length=1, max_length=100)
    date: date
    notes: Optional[str] = None


class RecordUpdate(BaseModel):
    amount: Optional[float] = Field(None, gt=0)
    type: Optional[TypeEnum] = None
    category: Optional[str] = Field(None, min_length=1, max_length=100)
    date: Optional[date] = None
    notes: Optional[str] = None


class RecordOut(BaseModel):
    id: int
    amount: float
    type: TypeEnum
    category: str
    date: date
    notes: Optional[str]
    created_by: int
    created_at: datetime

    class Config:
        from_attributes = True


# --- Session ---
class SessionUser(BaseModel):
    id: int
    username: str
    role: RoleEnum
    is_active: bool