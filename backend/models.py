from sqlalchemy import Column, Integer, String, Boolean, Text, JSON, ForeignKey, DateTime, BigInteger, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

class User(Base):
    __tablename__ = "users"

    id         = Column(Integer, primary_key=True, index=True)
    first_name = Column(String(100), nullable=True)
    last_name = Column(String(100), nullable=True)
    username = Column(String(30), nullable=True, unique=True)
    name       = Column(String(100))
    email      = Column(String(255), unique=True, index=True)
    password   = Column(String(255))
    role       = Column(String(50), default="Individual")
    company    = Column(String(100), nullable=True)
    avatar     = Column(String(255), nullable=True)
    cover      = Column(String(255), nullable=True)
    is_admin   = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    analyses = relationship("Analysis", back_populates="user", cascade="all, delete")


class Analysis(Base):
    __tablename__ = "analyses"

    id           = Column(Integer, primary_key=True, index=True)
    user_id      = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    file_name    = Column(String(255))
    file_size    = Column(BigInteger, default=0)
    risk_score   = Column(Integer, default=0)
    risk_level   = Column(String(10), default="ok")
    summary      = Column(Text)
    flags        = Column(JSON)
    categories   = Column(JSON)
    word_count   = Column(Integer, default=0)
    clause_count = Column(Integer, default=0)
    ai_powered   = Column(Boolean, default=False)
    created_at   = Column(DateTime, server_default=func.now())
    updated_at   = Column(DateTime, server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="analyses")

    # History lists filter by user and sort newest first. PostgreSQL does not index
    # foreign keys on its own, so without this each list scans the whole table.
    __table_args__ = (Index("ix_analyses_user_created", "user_id", "created_at"),)

    @property
    def risk_color(self):
        return {
            "high":   {"text": "#b81c1c", "bg": "#fdf0f0", "border": "#e8b0b0"},
            "medium": {"text": "#b85c00", "bg": "#fff4e6", "border": "rgba(184,92,0,.25)"},
            "low":    {"text": "#2563eb", "bg": "#eff6ff", "border": "#bfdbfe"},
        }.get(self.risk_level, {"text": "#2d7a4f", "bg": "#edf7f1", "border": "#a0d4b8"})

    @property
    def risk_label(self):
        return {
            "high":   "HIGH RISK",
            "medium": "MEDIUM RISK",
            "low":    "LOW RISK",
        }.get(self.risk_level, "NO SCORED ISSUES")


class DeletedEmail(Base):
    """An email whose account was deleted. Holds it for 60 days so it cannot sign up again at once.
    Only a keyed hash (HMAC with SECRET_KEY) is stored, never the address."""
    __tablename__ = 'deleted_emails'

    email_hash = Column(String(64), primary_key=True)
    deleted_at = Column(DateTime(timezone=True), nullable=False, index=True)
