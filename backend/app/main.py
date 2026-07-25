from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from fastapi.middleware.cors import CORSMiddleware
import os
import secrets
from .database import engine, Base
from .routers import documents, chat

# Create tables
from .database import migrate_database
Base.metadata.create_all(bind=engine)
migrate_database(engine)

app = FastAPI(title="Paper Reader API")

# Setup CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBasic()

def verify_credentials(credentials: HTTPBasicCredentials = Depends(security)):
    expected_user = os.environ.get("AUTH_USER", "admin")
    expected_pass = os.environ.get("AUTH_PASS", "admin")
    
    is_user_ok = secrets.compare_digest(credentials.username.encode("utf8"), expected_user.encode("utf8"))
    is_pass_ok = secrets.compare_digest(credentials.password.encode("utf8"), expected_pass.encode("utf8"))
    
    if not (is_user_ok and is_pass_ok):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username

# API Routers
app.include_router(documents.router, prefix="/api/documents", tags=["documents"], dependencies=[Depends(verify_credentials)])
app.include_router(chat.router, prefix="/api/chat", tags=["chat"], dependencies=[Depends(verify_credentials)])

@app.get("/api/health")
def health_check():
    return {"status": "ok"}
