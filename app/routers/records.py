from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_
from typing import Optional
from datetime import date
from app.database import get_db
from app.models import FinancialRecord, TypeEnum
from app.schemas import RecordCreate, RecordUpdate, RecordOut, SessionUser
from app.services.auth import require_roles, get_current_user

router = APIRouter(prefix="/api/records", tags=["records"])

read_roles = require_roles("viewer", "analyst", "admin")
write_roles = require_roles("analyst", "admin")


@router.get("/", response_model=list[RecordOut])
def list_records(
    type: Optional[TypeEnum] = Query(None),
    category: Optional[str] = Query(None),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    _: SessionUser = Depends(read_roles),
):
    q = db.query(FinancialRecord)
    filters = []
    if type:
        filters.append(FinancialRecord.type == type)
    if category:
        filters.append(FinancialRecord.category.ilike(f"%{category}%"))
    if date_from:
        filters.append(FinancialRecord.date >= date_from)
    if date_to:
        filters.append(FinancialRecord.date <= date_to)
    if filters:
        q = q.filter(and_(*filters))
    return q.order_by(FinancialRecord.date.desc()).all()


@router.post("/", response_model=RecordOut, status_code=201)
def create_record(
    payload: RecordCreate,
    db: Session = Depends(get_db),
    user: SessionUser = Depends(write_roles),
):
    record = FinancialRecord(**payload.model_dump(), created_by=user.id)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/{record_id}", response_model=RecordOut)
def get_record(record_id: int, db: Session = Depends(get_db), _=Depends(read_roles)):
    record = db.query(FinancialRecord).filter(FinancialRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    return record


@router.patch("/{record_id}", response_model=RecordOut)
def update_record(
    record_id: int,
    payload: RecordUpdate,
    db: Session = Depends(get_db),
    _=Depends(write_roles),
):
    record = db.query(FinancialRecord).filter(FinancialRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(record, field, value)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/{record_id}", status_code=204)
def delete_record(record_id: int, db: Session = Depends(get_db), _=Depends(require_roles("admin"))):
    record = db.query(FinancialRecord).filter(FinancialRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    db.delete(record)
    db.commit()