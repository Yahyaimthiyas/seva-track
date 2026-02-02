# SevaTrack Backend Architecture

## Recommended Tech Stack

### Core Backend
- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Fastify (high performance) or Express.js
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis for session management and caching
- **Queue**: Bull Queue with Redis for background jobs

### Cloud Infrastructure
- **Hosting**: AWS ECS/Fargate or Railway/Render for simplicity
- **Database**: AWS RDS PostgreSQL or Supabase
- **File Storage**: AWS S3 with CloudFront CDN
- **Monitoring**: AWS CloudWatch + Sentry for error tracking

## API Structure

### Authentication Endpoints
```
POST /api/auth/register
POST /api/auth/login
POST /api/auth/refresh
POST /api/auth/logout
POST /api/auth/forgot-password
POST /api/auth/reset-password
```

### Report Management
```
GET    /api/reports                    # List reports with filters
POST   /api/reports                    # Create new report
GET    /api/reports/:id                # Get specific report
PUT    /api/reports/:id                # Update report
DELETE /api/reports/:id                # Delete report
GET    /api/reports/user/:userId       # User's reports
POST   /api/reports/:id/status         # Update report status
```

### File Management
```
POST /api/files/presigned-url          # Get presigned URL for upload
POST /api/files/analyze                # Analyze image with AI
GET  /api/files/:id                    # Get file metadata
```

### Location & Categories
```
GET /api/categories                    # Get issue categories
GET /api/locations/reverse-geocode     # Reverse geocode coordinates
GET /api/locations/nearby              # Get nearby reports
```

### Admin Endpoints
```
GET    /api/admin/reports              # Admin report dashboard
PUT    /api/admin/reports/:id/assign   # Assign report to department
POST   /api/admin/reports/:id/update   # Update report status with notes
GET    /api/admin/analytics            # Get analytics data
```

## Database Schema (PostgreSQL)

### Users Table
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20),
  name VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  role VARCHAR(50) DEFAULT 'citizen',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Reports Table
```sql
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100) NOT NULL,
  severity VARCHAR(20) NOT NULL,
  status VARCHAR(50) DEFAULT 'submitted',
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  address TEXT,
  image_urls TEXT[],
  ai_analysis JSONB,
  assigned_to VARCHAR(255),
  resolution_notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  resolved_at TIMESTAMP
);

CREATE INDEX idx_reports_location ON reports USING GIST (
  ll_to_earth(latitude, longitude)
);
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_category ON reports(category);
```

### Report Updates Table
```sql
CREATE TABLE report_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID REFERENCES reports(id),
  status VARCHAR(50) NOT NULL,
  notes TEXT,
  updated_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
);
```

## Environment Variables
```env
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/sevatrack
REDIS_URL=redis://localhost:6379

# AWS
AWS_REGION=ap-south-1
AWS_S3_BUCKET=sevatrack-prod
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx

# AI Services
GEMINI_API_KEY=xxx
IMAGE_ANALYSIS_URL=https://ai.sevatrack.com

# App Config
JWT_SECRET=your-super-secret-key
NODE_ENV=production
PORT=3000

# Notifications
FCM_SERVER_KEY=xxx
TWILIO_SID=xxx
TWILIO_TOKEN=xxx
```
