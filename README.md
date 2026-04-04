# Finance Dashboard

A simple finance dashboard with role-based access control built with **FastAPI + PostgreSQL + Vanilla JS**.

## Project Structure

```
finance-dashboard/
├── main.py                  # App entry point
├── requirements.txt
├── app/
│   ├── database.py          # DB connection & session
│   ├── models.py            # SQLAlchemy models
│   ├── schemas.py           # Pydantic schemas
│   ├── routers/
│   │   ├── auth.py          # Login / logout / me
│   │   ├── users.py         # User CRUD (admin)
│   │   ├── records.py       # Financial records CRUD
│   │   └── dashboard.py     # Summary / analytics
│   └── services/
│       └── auth.py          # Password hashing, session auth, role guards
└── static/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

## Roles & Permissions

| Action                        | Viewer | Analyst | Admin |
|-------------------------------|--------|---------|-------|
| View records & dashboard      | ✅     | ✅      | ✅    |
| Create / edit records         | ❌     | ✅      | ✅    |
| Delete records                | ❌     | ❌      | ✅    |
| View users list               | ❌     | ✅      | ✅    |
| Create / edit / delete users  | ❌     | ❌      | ✅    |

## Setup

### 1. PostgreSQL

Create a database:
```sql
CREATE DATABASE finance_db;
```

### 2. Configure DB URL

Either set the environment variable:
```bash
export DATABASE_URL="postgresql://your_user:your_password@localhost:5432/finance_db"
```

Or edit `app/database.py` and update the default `DATABASE_URL`.

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Run the server

```bash
uvicorn main:app --reload
```

Open **http://localhost:8000** in your browser.

## Default Admin

On first startup, the app automatically creates:
- **Username:** `admin`
- **Password:** `admin123`

Change this in `main.py` → `seed_admin()`.

## API Docs

FastAPI's auto-generated docs are available at:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Assumptions

- Session-based auth using server-side cookies (no JWT).
- Sessions use a simple secret key — change `secret_key` in `main.py` for production.
- All amounts are stored as floats. Currency display uses INR (can be changed in `app.js`).
- The `analyst` role can create/edit but not delete records, and can view users but not manage them.