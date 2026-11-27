from datetime import datetime

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_db_utc_now(db: Session) -> datetime:
    return db.execute(
        text("SELECT CONVERT(DATETIMEOFFSET(0), TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00'))")
    ).scalar_one()