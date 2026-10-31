"""Additive metadata table: existing analyses and source documents are preserved."""
from sqlalchemy import Column, ForeignKey, Integer, JSON
from sqlalchemy.orm import relationship, backref
from database import Base


class AnalysisReview(Base):
    __tablename__ = 'analysis_reviews'
    analysis_id = Column(Integer, ForeignKey('analyses.id', ondelete='CASCADE'), primary_key=True)
    details = Column(JSON, nullable=False)
    analysis = relationship('Analysis', backref=backref('review_record', uselist=False,
                                                        cascade='all, delete-orphan'))
