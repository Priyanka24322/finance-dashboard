from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from app.database import get_db
from app.models import FinancialRecord, TypeEnum
from app.services.auth import require_roles

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

read_roles = require_roles("viewer", "analyst", "admin")


@router.get("/summary")
def summary(db: Session = Depends(get_db), _=Depends(read_roles)):
    def total(type_: TypeEnum):
        result = db.query(func.sum(FinancialRecord.amount)).filter(
            FinancialRecord.type == type_
        ).scalar()
        return result or 0.0

    income = total(TypeEnum.income)
    expense = total(TypeEnum.expense)

    return {
        "total_income": income,
        "total_expenses": expense,
        "net_balance": income - expense,
    }


@router.get("/by-category")
def by_category(db: Session = Depends(get_db), _=Depends(read_roles)):
    rows = (
        db.query(FinancialRecord.category, FinancialRecord.type, func.sum(FinancialRecord.amount))
        .group_by(FinancialRecord.category, FinancialRecord.type)
        .all()
    )
    result = {}
    for category, type_, total in rows:
        if category not in result:
            result[category] = {"income": 0.0, "expense": 0.0}
        result[category][type_.value] += total
    return result


@router.get("/monthly-trends")
def monthly_trends(db: Session = Depends(get_db), _=Depends(read_roles)):
    rows = (
        db.query(
            extract("year", FinancialRecord.date).label("year"),
            extract("month", FinancialRecord.date).label("month"),
            FinancialRecord.type,
            func.sum(FinancialRecord.amount),
        )
        .group_by("year", "month", FinancialRecord.type)
        .order_by("year", "month")
        .all()
    )
    trends = {}
    for year, month, type_, total in rows:
        key = f"{int(year)}-{int(month):02d}"
        if key not in trends:
            trends[key] = {"income": 0.0, "expense": 0.0}
        trends[key][type_.value] += total
    return trends


@router.get("/recent")
def recent(db: Session = Depends(get_db), _=Depends(read_roles)):
    records = (
        db.query(FinancialRecord)
        .order_by(FinancialRecord.date.desc())
        .limit(10)
        .all()
    )
    return [
        {
            "id": r.id,
            "amount": r.amount,
            "type": r.type.value,
            "category": r.category,
            "date": str(r.date),
            "notes": r.notes,
        }
        for r in records
    ]