from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
import os
import shutil
import re
import time
import requests
from datetime import datetime

from .. import models
from ..database import get_db, SessionLocal
from ..services.mineru_service import mineru_service

router = APIRouter()

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "pdfs")
os.makedirs(UPLOAD_DIR, exist_ok=True)

class LinkImportRequest(BaseModel):
    url: str
    title: Optional[str] = None

def get_arxiv_title(arxiv_id: str) -> str:
    try:
        res = requests.get(f"http://export.arxiv.org/api/query?id_list={arxiv_id}", timeout=10)
        if res.status_code == 200:
            matches = re.findall(r"<entry>.*?<title>(.*?)</title>", res.text, re.DOTALL)
            if matches:
                title = matches[0].strip().replace("\n", " ")
                title = " ".join(title.split())
                return title
    except Exception as e:
        print(f"Failed to fetch arXiv title for {arxiv_id}: {e}")
    return f"arXiv:{arxiv_id}"

def parse_document_task(doc_id: int):
    # Session factory helper to use a separate session in background thread
    db = SessionLocal()
    try:
        doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
        if not doc:
            return
        
        doc.parse_status = "parsing"
        doc.parse_error = None
        db.commit()

        # Step 1: Resolve PDF URL
        pdf_url = doc.url
        if not pdf_url:
            if not doc.file_path or not os.path.exists(doc.file_path):
                raise Exception("Physical PDF file not found on disk, and no public URL provided.")
            # Local PDF file. Must upload to temp public host
            pdf_url = mineru_service.upload_file_to_temp_host(doc.file_path)
        
        # Step 2: Create task in MinerU
        task_id = mineru_service.create_extract_task(pdf_url)
        doc.mineru_task_id = task_id
        db.commit()
        
        # Step 3: Poll status
        max_polls = 120 # 120 * 5s = 600s (10 minutes)
        poll_count = 0
        state = "pending"
        zip_url = ""
        
        while poll_count < max_polls:
            time.sleep(5)
            poll_count += 1
            
            # Re-fetch document inside polling loop to verify it wasn't cancelled or deleted
            current_doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
            if not current_doc:
                print(f"Document {doc_id} was deleted during parsing.")
                return

            status_data = mineru_service.check_task_status(task_id)
            state = status_data.get("state")
            print(f"Document {doc_id} parsing state: {state} (Poll {poll_count}/{max_polls})")
            
            if state == "done":
                zip_url = status_data.get("full_zip_url")
                break
            elif state == "failed":
                err_msg = status_data.get("err_msg", "Extraction failed on MinerU.")
                raise Exception(err_msg)
                
        if state != "done":
            raise Exception("Parsing timed out after 10 minutes.")
            
        # Step 4: Download and extract markdown
        markdown_content = mineru_service.download_and_extract_markdown(zip_url)
        
        # Step 5: Save results
        # Re-fetch one more time to avoid transaction stale issues
        doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
        doc.markdown_content = markdown_content
        doc.parse_status = "parsed"
        doc.parse_error = None
        db.commit()
        print(f"Document {doc_id} parsed successfully!")
        
    except Exception as e:
        db.rollback()
        try:
            doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
            if doc:
                doc.parse_status = "failed"
                doc.parse_error = str(e)
                db.commit()
        except Exception as inner_e:
            print(f"Failed to save failed status to DB: {inner_e}")
        print(f"Error parsing document {doc_id}: {e}")
    finally:
        db.close()

@router.post("/upload")
async def upload_document(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
    
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    
    # Save the file
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    title = file.filename.replace('.pdf', '')
    
    db_doc = models.Document(
        filename=file.filename,
        file_path=file_path,
        title=title,
        parse_status="not_parsed",
        upload_date=datetime.utcnow()
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)
    
    return db_doc

@router.post("/import-link")
async def import_document_link(req: LinkImportRequest, db: Session = Depends(get_db)):
    url = req.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="URL cannot be empty")
        
    # Standardize arXiv abstract links to direct PDF links
    # e.g., 'https://arxiv.org/abs/2403.05530' -> 'https://arxiv.org/pdf/2403.05530.pdf'
    title = req.title
    arxiv_id_match = re.search(r"arxiv\.org/abs/([a-zA-Z0-9\.\-]+)", url)
    if arxiv_id_match:
        arxiv_id = arxiv_id_match.group(1)
        url = f"https://arxiv.org/pdf/{arxiv_id}.pdf"
        if not title:
            title = get_arxiv_title(arxiv_id)
    elif re.search(r"arxiv\.org/pdf/([a-zA-Z0-9\.\-]+)", url):
        arxiv_id = re.search(r"arxiv\.org/pdf/([a-zA-Z0-9\.\-]+)", url).group(1)
        if not url.endswith(".pdf"):
            url = url + ".pdf"
        if not title:
            title = get_arxiv_title(arxiv_id)

    # General fallback title if not found
    if not title:
        # Extract filename from URL
        filename_match = re.search(r"/([^/]+?\.(?:pdf|html|doc|docx|ppt|pptx))$", url, re.IGNORECASE)
        if filename_match:
            title = filename_match.group(1).replace(".pdf", "").replace(".PDF", "")
        else:
            title = "Imported Document"

    filename = title + ".pdf"

    db_doc = models.Document(
        filename=filename,
        file_path=None, # No local file initially
        title=title,
        url=url,
        parse_status="not_parsed",
        upload_date=datetime.utcnow()
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)
    
    return db_doc

@router.post("/{doc_id}/parse")
def start_document_parsing(doc_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    if doc.parse_status == "parsing":
        return {"status": "already_parsing", "doc_id": doc_id}

    # Set parse status to parsing immediately in request thread
    doc.parse_status = "parsing"
    doc.parse_error = None
    db.commit()

    # Trigger background task
    background_tasks.add_task(parse_document_task, doc_id)
    
    return {"status": "parsing_started", "doc_id": doc_id}

@router.get("/")
def list_documents(db: Session = Depends(get_db)):
    documents = db.query(models.Document).order_by(models.Document.upload_date.desc()).all()
    return documents

@router.get("/{doc_id}")
def get_document(doc_id: int, db: Session = Depends(get_db)):
    doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc

from fastapi.responses import FileResponse

@router.get("/{doc_id}/file")
def get_document_file(doc_id: int, db: Session = Depends(get_db)):
    doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    if doc.file_path and os.path.exists(doc.file_path):
        return FileResponse(doc.file_path, media_type="application/pdf", filename=doc.filename)
    elif doc.url:
        from fastapi.responses import RedirectResponse
        return RedirectResponse(doc.url)
    else:
        raise HTTPException(status_code=404, detail="Neither local file nor source URL is available.")
