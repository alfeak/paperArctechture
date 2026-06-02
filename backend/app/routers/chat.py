from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional

from .. import models
from ..database import get_db
from ..services.llm_service import llm_service

router = APIRouter()

class TranslationRequest(BaseModel):
    text: str

class ChatRequest(BaseModel):
    document_id: int
    page_number: int
    block_id: str
    block_text: str
    user_note: str

class NoteResponse(BaseModel):
    id: int
    document_id: int
    page_number: int
    block_id: str
    block_text: str
    content: Optional[str]
    ai_response: Optional[str]
    
    class Config:
        from_attributes = True

@router.post("/translate")
def translate_text(req: TranslationRequest):
    result = llm_service.translate_block(req.text)
    return {"translation": result}

@router.post("/note", response_model=NoteResponse)
def add_note_and_chat(req: ChatRequest, db: Session = Depends(get_db)):
    # Verify document exists
    doc = db.query(models.Document).filter(models.Document.id == req.document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    # Get AI response
    ai_response = llm_service.chat_with_block(req.block_text, req.user_note)
    
    # Save to db
    db_note = models.Note(
        document_id=req.document_id,
        page_number=req.page_number,
        block_id=req.block_id,
        block_text=req.block_text,
        content=req.user_note,
        ai_response=ai_response
    )
    db.add(db_note)
    db.commit()
    db.refresh(db_note)
    
    return db_note

@router.get("/notes/{document_id}", response_model=List[NoteResponse])
def get_notes(document_id: int, db: Session = Depends(get_db)):
    notes = db.query(models.Note).filter(models.Note.document_id == document_id).order_by(models.Note.created_at.asc()).all()
    return notes
