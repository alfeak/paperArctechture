from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, index=True)
    file_path = Column(String, nullable=True) # Allow nullable for link imports
    title = Column(String, nullable=True)
    author = Column(String, nullable=True)
    abstract = Column(Text, nullable=True)
    upload_date = Column(DateTime, default=datetime.utcnow)
    
    # New parsing columns
    parse_status = Column(String, default="not_parsed")
    parse_error = Column(Text, nullable=True)
    markdown_content = Column(Text, nullable=True)
    url = Column(String, nullable=True)
    mineru_task_id = Column(String, nullable=True)
    
    notes = relationship("Note", back_populates="document", cascade="all, delete-orphan")

class Note(Base):
    __tablename__ = "notes"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"))
    page_number = Column(Integer)
    # Bounding box or block identifier
    block_id = Column(String, index=True) 
    block_text = Column(Text)
    content = Column(Text, nullable=True) # User's thought note
    ai_response = Column(Text, nullable=True) # AI's response or translation
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="notes")
