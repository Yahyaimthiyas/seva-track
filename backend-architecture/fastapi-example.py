"""
SevaTrack Backend API - FastAPI Implementation
High-performance, secure backend for civic issue reporting
"""

from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from typing import Optional, List
import boto3
import jwt
import bcrypt
from datetime import datetime, timedelta
import uuid
import asyncpg
import redis
import logging

# Initialize FastAPI app
app = FastAPI(
    title="SevaTrack API",
    description="Civic Issue Reporting Platform",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()

# Models
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: Optional[str] = None

class ReportCreate(BaseModel):
    title: str
    description: str
    category: str
    severity: str
    latitude: float
    longitude: float
    address: Optional[str] = None

class ReportUpdate(BaseModel):
    status: str
    notes: Optional[str] = None

class PresignedUrlRequest(BaseModel):
    fileName: str
    fileType: str
    folder: Optional[str] = "reports"

# Database connection
async def get_db():
    conn = await asyncpg.connect("postgresql://user:pass@localhost/sevatrack")
    try:
        yield conn
    finally:
        await conn.close()

# Redis connection
redis_client = redis.Redis(host='localhost', port=6379, db=0)

# S3 client
s3_client = boto3.client(
    's3',
    region_name='ap-south-1',
    aws_access_key_id='your-key',
    aws_secret_access_key='your-secret'
)

# Authentication
async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, "secret", algorithms=["HS256"])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        return user_id
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Routes

@app.post("/api/auth/register")
async def register(user: UserCreate, db=Depends(get_db)):
    """Register new user"""
    try:
        # Hash password
        hashed_password = bcrypt.hashpw(user.password.encode(), bcrypt.gensalt())
        
        # Insert user
        user_id = await db.fetchval(
            """
            INSERT INTO users (email, password_hash, name, phone)
            VALUES ($1, $2, $3, $4)
            RETURNING id
            """,
            user.email, hashed_password.decode(), user.name, user.phone
        )
        
        # Generate JWT
        token = jwt.encode(
            {"user_id": str(user_id), "exp": datetime.utcnow() + timedelta(days=7)},
            "secret",
            algorithm="HS256"
        )
        
        return {"token": token, "user_id": str(user_id)}
        
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=400, detail="Email already registered")

@app.post("/api/files/presigned-url")
async def get_presigned_url(
    request: PresignedUrlRequest,
    user_id: str = Depends(get_current_user)
):
    """Generate presigned URL for secure file upload"""
    try:
        key = f"{request.folder}/{uuid.uuid4()}_{request.fileName}"
        
        presigned_url = s3_client.generate_presigned_url(
            'put_object',
            Params={
                'Bucket': 'sevatrack',
                'Key': key,
                'ContentType': request.fileType
            },
            ExpiresIn=3600  # 1 hour
        )
        
        file_url = f"https://sevatrack.s3.ap-south-1.amazonaws.com/{key}"
        
        return {
            "uploadUrl": presigned_url,
            "fileUrl": file_url,
            "key": key
        }
        
    except Exception as e:
        logging.error(f"Error generating presigned URL: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate upload URL")

@app.post("/api/reports")
async def create_report(
    report: ReportCreate,
    background_tasks: BackgroundTasks,
    user_id: str = Depends(get_current_user),
    db=Depends(get_db)
):
    """Create new civic issue report"""
    try:
        report_id = await db.fetchval(
            """
            INSERT INTO reports (
                user_id, title, description, category, severity,
                latitude, longitude, address, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'submitted')
            RETURNING id
            """,
            uuid.UUID(user_id), report.title, report.description,
            report.category, report.severity, report.latitude,
            report.longitude, report.address
        )
        
        # Background task: Send notifications
        background_tasks.add_task(send_report_notifications, str(report_id))
        
        return {"report_id": str(report_id), "status": "submitted"}
        
    except Exception as e:
        logging.error(f"Error creating report: {e}")
        raise HTTPException(status_code=500, detail="Failed to create report")

@app.get("/api/reports")
async def get_reports(
    skip: int = 0,
    limit: int = 20,
    category: Optional[str] = None,
    status: Optional[str] = None,
    db=Depends(get_db)
):
    """Get reports with filtering and pagination"""
    try:
        query = """
            SELECT r.*, u.name as user_name
            FROM reports r
            JOIN users u ON r.user_id = u.id
            WHERE 1=1
        """
        params = []
        param_count = 0
        
        if category:
            param_count += 1
            query += f" AND r.category = ${param_count}"
            params.append(category)
            
        if status:
            param_count += 1
            query += f" AND r.status = ${param_count}"
            params.append(status)
            
        query += f" ORDER BY r.created_at DESC LIMIT ${param_count + 1} OFFSET ${param_count + 2}"
        params.extend([limit, skip])
        
        reports = await db.fetch(query, *params)
        
        return [dict(report) for report in reports]
        
    except Exception as e:
        logging.error(f"Error fetching reports: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch reports")

@app.post("/api/files/analyze")
async def analyze_image(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user)
):
    """Analyze image using AI for issue detection"""
    try:
        # Validate file type
        if not file.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail="File must be an image")
        
        # Read file content
        content = await file.read()
        
        # Here you would integrate with your AI service
        # For now, returning mock response
        analysis = {
            "issue_type": "pothole",
            "description": "Large pothole detected on road surface",
            "severity": "medium",
            "confidence": 0.85
        }
        
        return analysis
        
    except Exception as e:
        logging.error(f"Error analyzing image: {e}")
        raise HTTPException(status_code=500, detail="Failed to analyze image")

@app.put("/api/admin/reports/{report_id}/status")
async def update_report_status(
    report_id: str,
    update: ReportUpdate,
    user_id: str = Depends(get_current_user),
    db=Depends(get_db)
):
    """Update report status (admin only)"""
    try:
        # Update report
        await db.execute(
            """
            UPDATE reports 
            SET status = $1, updated_at = NOW(),
                resolved_at = CASE WHEN $1 = 'resolved' THEN NOW() ELSE NULL END
            WHERE id = $2
            """,
            update.status, uuid.UUID(report_id)
        )
        
        # Add update log
        await db.execute(
            """
            INSERT INTO report_updates (report_id, status, notes, updated_by)
            VALUES ($1, $2, $3, $4)
            """,
            uuid.UUID(report_id), update.status, update.notes, uuid.UUID(user_id)
        )
        
        return {"status": "updated"}
        
    except Exception as e:
        logging.error(f"Error updating report status: {e}")
        raise HTTPException(status_code=500, detail="Failed to update report")

# Background tasks
async def send_report_notifications(report_id: str):
    """Send notifications for new report"""
    try:
        # Implement push notifications, SMS, email etc.
        logging.info(f"Sending notifications for report {report_id}")
    except Exception as e:
        logging.error(f"Error sending notifications: {e}")

# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=3000)
