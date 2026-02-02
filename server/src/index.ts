import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { MongoClient, Db } from 'mongodb';
import morgan from 'morgan';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// MongoDB connection
let db: Db;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/sevatrack';

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('combined'));

// MongoDB connection function
async function connectToMongoDB() {
  try {
    const client = new MongoClient(MONGODB_URI);
    await client.connect();
    db = client.db('sevatrack');
    console.log('Connected to MongoDB successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
}

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    // Check MongoDB connection
    await db.admin().ping();
    res.json({
      status: 'healthy',
      mongodb: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      mongodb: 'disconnected',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
});

// Reports endpoints
app.get('/api/reports', async (req, res) => {
  try {
    const reports = await db.collection('reports').find({}).sort({ createdAt: -1 }).toArray();
    res.json(reports);
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

app.get('/api/reports/:id', async (req, res) => {
  try {
    const report = await db.collection('reports').findOne({ id: req.params.id });
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    res.json(report);
  } catch (error) {
    console.error('Error fetching report:', error);
    res.status(500).json({ error: 'Failed to fetch report' });
  }
});

app.post('/api/reports', async (req, res) => {
  try {
    const report = {
      ...req.body,
      id: `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    const result = await db.collection('reports').insertOne(report);
    res.status(201).json({ id: report.id, _id: result.insertedId });
  } catch (error) {
    console.error('Error creating report:', error);
    res.status(500).json({ error: 'Failed to create report' });
  }
});

app.put('/api/reports/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const result = await db.collection('reports').updateOne(
      { id: req.params.id },
      { 
        $set: { 
          status, 
          updatedAt: new Date().toISOString() 
        } 
      }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Report not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating report status:', error);
    res.status(500).json({ error: 'Failed to update report status' });
  }
});

app.delete('/api/reports/:id', async (req, res) => {
  try {
    const result = await db.collection('reports').deleteOne({ id: req.params.id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Report not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({ error: 'Failed to delete report' });
  }
});

// Users endpoints
app.get('/api/users/:uid', async (req, res) => {
  try {
    const user = await db.collection('users').findOne({ uid: req.params.uid });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { uid, email, displayName, photoURL } = req.body;
    
    // Check if user already exists
    const existingUser = await db.collection('users').findOne({ uid });
    if (existingUser) {
      // Update last login
      await db.collection('users').updateOne(
        { uid },
        { $set: { lastLoginAt: new Date().toISOString() } }
      );
      return res.json(existingUser);
    }

    // Create new user
    const user = {
      uid,
      email,
      displayName,
      photoURL,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    };
    
    const result = await db.collection('users').insertOne(user);
    res.status(201).json({ ...user, _id: result.insertedId });
  } catch (error) {
    console.error('Error creating/updating user:', error);
    res.status(500).json({ error: 'Failed to create/update user' });
  }
});

// Statistics endpoint
app.get('/api/stats', async (req, res) => {
  try {
    const reports = await db.collection('reports').find({}).toArray();
    
    const stats = {
      total: reports.length,
      byStatus: {} as Record<string, number>,
      byCategory: {} as Record<string, number>,
      bySeverity: {} as Record<string, number>
    };

    reports.forEach(report => {
      stats.byStatus[report.status] = (stats.byStatus[report.status] || 0) + 1;
      stats.byCategory[report.category] = (stats.byCategory[report.category] || 0) + 1;
      stats.bySeverity[report.severity] = (stats.bySeverity[report.severity] || 0) + 1;
    });

    res.json(stats);
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Start server
async function startServer() {
  try {
    await connectToMongoDB();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();