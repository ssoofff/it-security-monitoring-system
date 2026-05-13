import os
from datetime import datetime
from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, Text
from sqlalchemy.orm import DeclarativeBase, Session

_DB_PATH = os.environ.get(
    "DB_PATH",
    os.path.join(os.path.dirname(__file__), "compliance.db"),
)
# Проверка на наличие родительской директороии
os.makedirs(os.path.dirname(_DB_PATH), exist_ok=True)
DATABASE_URL = f"sqlite:///{_DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})


class Base(DeclarativeBase):
    pass


class CheckHistory(Base):
    __tablename__ = "check_history"

    id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    mode = Column(String(50), nullable=False)
    rows_checked = Column(Integer, nullable=False)
    compliance_percent = Column(Float, nullable=False)
    violations_count = Column(Integer, nullable=False)
    report_json = Column(Text, nullable=False)  # JSON string of full results


def init_db() -> None:
    Base.metadata.create_all(bind=engine)


def get_db():
    db = Session(engine)
    try:
        yield db
    finally:
        db.close()

