import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine
from routers import auth_router, bursary_router, loans_router, members_router

load_dotenv()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize SQLAlchemy metadata tables on application startup."""
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Zimco Co-operative Society API",
    description="Modular FastAPI + PostgreSQL backend with ACID financial transactions and Argon2/JWT RBAC.",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173")
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(members_router.router)
app.include_router(loans_router.router)
app.include_router(bursary_router.router)


@app.get("/health", tags=["System"])
def health_check() -> dict[str, str]:
    """Liveness probe endpoint."""
    return {"status": "healthy", "service": "zimco-cooperative-api"}
