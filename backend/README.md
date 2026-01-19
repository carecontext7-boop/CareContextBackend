# Healthcare Backend API

A Node.js backend application built with Express and MongoDB.

## Features

- Express.js server
- MongoDB database with Mongoose ODM
- JWT authentication
- Password hashing with bcrypt
- CORS enabled
- Environment variable configuration
- ES Modules support

## Installation

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
   - Copy `.env.example` to `.env` (if applicable)
   - Update the values in `.env`

3. Start the server:
```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

## Project Structure

```
backend/
├── config/          # Configuration files
├── controllers/     # Route controllers
├── models/          # Database models
├── routes/          # API routes
├── middleware/      # Custom middleware
├── utils/           # Utility functions
├── server.js        # Entry point
├── package.json     # Dependencies
└── .env             # Environment variables
```

## Environment Variables

- `PORT` - Server port (default: 5000)
- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - Secret key for JWT
- `NODE_ENV` - Environment (development/production)

## API Endpoints

### Health Check
- `GET /` - API status
- `GET /api/health` - Health check endpoint

## Dependencies

- **express** - Web framework
- **mongoose** - MongoDB ODM
- **jsonwebtoken** - JWT authentication
- **bcrypt** - Password hashing
- **dotenv** - Environment variables
- **cors** - Cross-origin resource sharing
