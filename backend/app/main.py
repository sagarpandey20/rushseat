import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.auth import router as auth_router
from app.bookings import router as bookings_router
from app.database import MAX_CONNECTIONS, engine
from app.limiter import RequestLimiter
from app.events import router as events_router
from app.organiser import router as organiser_router
from app.waitlist import router as waitlist_router

app = FastAPI(title="RushSeat API")
app.add_middleware(RequestLimiter, limit=MAX_CONNECTIONS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)
app.include_router(waitlist_router)
app.include_router(organiser_router)


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "database": "connected"}
