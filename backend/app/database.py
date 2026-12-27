import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

load_dotenv()

# Also the number of requests handled at once (see limiter.py)
MAX_CONNECTIONS = 15

# Hosts give a postgresql:// address, but SQLAlchemy needs the driver's name too
DATABASE_URL = os.environ["DATABASE_URL"].replace(
    "postgresql://", "postgresql+psycopg://", 1
)

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_size=MAX_CONNECTIONS,
    max_overflow=0,
)
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as session:
        yield session
