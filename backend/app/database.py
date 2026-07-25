from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base
import os

# Create data directory if it doesn't exist
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
os.makedirs(DATA_DIR, exist_ok=True)

SQLALCHEMY_DATABASE_URL = f"sqlite:///{os.path.join(DATA_DIR, 'paper_reader.db')}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def migrate_database(engine):
    with engine.connect() as conn:
        try:
            cursor = conn.execute(text("PRAGMA table_info(documents)"))
            columns = [row[1] for row in cursor.fetchall()]
            if not columns:
                return
            
            new_cols = {
                "parse_status": "ALTER TABLE documents ADD COLUMN parse_status VARCHAR DEFAULT 'not_parsed'",
                "parse_error": "ALTER TABLE documents ADD COLUMN parse_error TEXT",
                "markdown_content": "ALTER TABLE documents ADD COLUMN markdown_content TEXT",
                "url": "ALTER TABLE documents ADD COLUMN url VARCHAR",
                "mineru_task_id": "ALTER TABLE documents ADD COLUMN mineru_task_id VARCHAR"
            }
            
            mutated = False
            for col_name, sql in new_cols.items():
                if col_name not in columns:
                    conn.execute(text(sql))
                    print(f"Database migration: Added column '{col_name}' successfully.")
                    mutated = True
            
            if mutated:
                conn.commit()
                print("Database migration: Transaction committed successfully.")
        except Exception as e:
            print(f"Database migration check failed: {e}")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
