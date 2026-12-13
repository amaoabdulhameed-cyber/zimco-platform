import os
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session
from dotenv import load_dotenv
from database import engine, Base, get_db
import models
from routers import auth_router, members_router, loans_router, deductions_router, inventory_router, staff_router, profile_router


load_dotenv()

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Zimco Co-operative Society API",
    description="Backend REST API for Member Savings, Loans, and Bursary Reconciliation",
    version="1.0.0",
)

raw_origins = os.getenv("CORS_ORIGINS", "")
origins = [o.strip().strip('"').strip("'").rstrip("/") for o in raw_origins.split(",") if o.strip() and o.strip() != "*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(members_router.router)
app.include_router(loans_router.router)
app.include_router(deductions_router.router)
app.include_router(inventory_router.router)
app.include_router(staff_router.router)
app.include_router(profile_router.router)

@app.get("/health", tags=["System"])
def health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}

@app.get("/api/profile-photos/{user_id}", tags=["Profile"])
def get_profile_photo(user_id: str):
    return {"userId": user_id.upper(), "photoUrl": None}