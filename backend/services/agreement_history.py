"""Private recovery checkpoints and immutable saved-draft snapshots."""
import hashlib
import json
from datetime import datetime, timedelta, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import relationship, backref
from database import Base

class AgreementRecovery(Base):
    __tablename__ = 'agreement_recovery'
    user_id = Column(Integer, ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    context = Column(String(40), primary_key=True)
    revision = Column(Integer, nullable=False, default=1)
    state = Column(JSON, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=False)
    user = relationship('User', backref=backref('recovery_checkpoints', cascade='all, delete-orphan'))

class AgreementVersion(Base):
    __tablename__ = 'agreement_versions'
    id = Column(Integer, primary_key=True)
    draft_id = Column(Integer, ForeignKey('agreement_drafts.id', ondelete='CASCADE'), nullable=False, index=True)
    version = Column(String(64), nullable=False)
    brief = Column(JSON, nullable=False)
    document = Column(JSON, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    draft = relationship('AgreementDraft', backref=backref('versions', cascade='all, delete-orphan'))
    __table_args__ = (UniqueConstraint('draft_id', 'version', name='uq_agreement_snapshot'),)


def draft_version(draft):
    value = {'title': draft.title, 'document': draft.document, 'brief': draft.brief}
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()


def snapshot(db, draft):
    version = draft_version(draft)
    existing = db.query(AgreementVersion).filter_by(draft_id=draft.id, version=version).first()
    if not existing:
        db.add(AgreementVersion(draft_id=draft.id, version=version, brief=draft.brief, document=draft.document))
    return version
