import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import visitRoutes from './routes/visitRoutes.js';
import consentRoutes from './routes/consentRoutes.js';
import patientAuthRoutes from './routes/patientAuthRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import timelineRoutes from './routes/timelineRoutes.js';
import patientSelfRoutes from './routes/patientSelfRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import aiRoutes from './routes/aiRoutes.js';

// Initialize Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'Healthcare API is running',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      'patient-auth': '/api/patient-auth',
      users: '/api/users',
      patients: '/api/patients',
      patient: '/api/patient',
      visits: '/api/visits',
      consents: '/api/consents',
      doctor: '/api/doctor',
      timeline: '/api/timeline',
      documents: '/api/documents',
      ai: '/api/ai',
    },
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/patient-auth', patientAuthRoutes);
app.use('/api/users', userRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/patient', patientSelfRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/consents', consentRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/timeline', timelineRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/ai', aiRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: 'Route not found',
    path: req.originalUrl,
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

export default app;
