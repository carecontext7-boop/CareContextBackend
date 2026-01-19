# Session Model Documentation

## Overview

The Session model manages user authentication sessions and JWT tokens. It provides session tracking, revocation capabilities, and automatic cleanup of expired sessions.

## Schema Definition

### Required Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `userId` | ObjectId | Yes | - | Reference to User who owns the session |
| `jwtId` | String | Yes | - | Unique JWT identifier (UUID) |
| `expiresAt` | Date | Yes | - | Session expiration timestamp |
| `revoked` | Boolean | No | false | Whether session has been revoked |
| `createdAt` | Date | No | Date.now | Session creation timestamp (immutable) |

### Additional Fields

| Field | Type | Description |
|-------|------|-------------|
| `ipAddress` | String | IP address of the client |
| `userAgent` | String | Browser/client user agent string |
| `deviceInfo` | String | Simplified device type (Mobile/Tablet/Desktop) |

## Indexes

- **userId** - For finding all sessions of a user
- **jwtId** (unique) - For fast JWT lookups
- **expiresAt** - For cleanup queries
- **revoked** - For filtering active sessions
- **Compound indexes**:
  - `userId + revoked` - Active sessions per user
  - `userId + expiresAt` - Valid sessions per user
  - `jwtId + revoked` - Session validation

## Virtual Properties

### `isExpired`
Returns true if the session has expired
```javascript
if (session.isExpired) {
  console.log('Session has expired');
}
```

### `isValid`
Returns true if session is not revoked and not expired
```javascript
if (session.isValid) {
  // Session can be used
}
```

## Instance Methods

### `session.revoke()`
Revoke the session (sets revoked to true)
```javascript
await session.revoke();
```

### `session.isSessionValid()`
Check if session is valid (not revoked and not expired)
```javascript
if (session.isSessionValid()) {
  // Process request
}
```

## Static Methods

### `Session.findActiveSessions(userId)`
Find all active (non-revoked, non-expired) sessions for a user
```javascript
const sessions = await Session.findActiveSessions(userId);
console.log(`User has ${sessions.length} active sessions`);
```

### `Session.findByJwtId(jwtId)`
Find a session by its JWT ID
```javascript
const session = await Session.findByJwtId(jwtId);
```

### `Session.revokeAllUserSessions(userId)`
Revoke all sessions for a specific user
```javascript
const result = await Session.revokeAllUserSessions(userId);
console.log(`Revoked ${result.modifiedCount} sessions`);
```

### `Session.revokeSession(jwtId)`
Revoke a specific session by JWT ID
```javascript
const session = await Session.revokeSession(jwtId);
```

### `Session.cleanupExpiredSessions()`
Delete all expired sessions from database
```javascript
const count = await Session.cleanupExpiredSessions();
console.log(`Deleted ${count} expired sessions`);
```

### `Session.cleanupRevokedSessions(daysOld = 30)`
Delete revoked sessions older than specified days
```javascript
const count = await Session.cleanupRevokedSessions(30);
console.log(`Deleted ${count} old revoked sessions`);
```

## Features

### Automatic Cleanup (TTL Index)
Sessions are automatically deleted 7 days after expiration using MongoDB TTL index.

### Pre-save Validation
Validates that expiration date is in the future when creating a new session.

## Usage Examples

### Creating a Session
```javascript
import { Session } from './models/index.js';
import { v4 as uuidv4 } from 'uuid';

const jwtId = uuidv4();
const expiresAt = new Date();
expiresAt.setHours(expiresAt.getHours() + 24); // 24 hours

const session = new Session({
  userId: '507f1f77bcf86cd799439011',
  jwtId,
  expiresAt,
  ipAddress: '192.168.1.1',
  userAgent: 'Mozilla/5.0...',
  deviceInfo: 'Desktop',
});

await session.save();
```

### Finding Active Sessions
```javascript
// All active sessions for a user
const sessions = await Session.findActiveSessions(userId);

// Find by JWT ID
const session = await Session.findByJwtId(jwtId);

// All sessions (including revoked/expired)
const allSessions = await Session.find({ userId });
```

### Revoking Sessions
```javascript
// Revoke single session
const session = await Session.findByJwtId(jwtId);
await session.revoke();

// Or using static method
await Session.revokeSession(jwtId);

// Revoke all user sessions (logout from all devices)
await Session.revokeAllUserSessions(userId);
```

### Cleanup
```javascript
// Clean up expired sessions
const expiredCount = await Session.cleanupExpiredSessions();

// Clean up old revoked sessions
const revokedCount = await Session.cleanupRevokedSessions(30);
```

## Authentication Flow

### 1. Login (Create Session)
```javascript
import { createSession } from './utils/sessionHelpers.js';

const { token, session, expiresAt } = await createSession(user, {
  ipAddress: req.ip,
  userAgent: req.headers['user-agent'],
  deviceInfo: 'Desktop',
  expiresIn: 24 * 60 * 60, // 24 hours
});

// Return token to client
res.json({ token, expiresAt });
```

### 2. Verify Token (Check Session)
```javascript
import { verifyToken } from './utils/sessionHelpers.js';

try {
  const { decoded, session } = await verifyToken(token);
  // Token and session are valid
  req.user = decoded;
} catch (error) {
  // Invalid token or revoked session
  res.status(401).json({ message: error.message });
}
```

### 3. Logout (Revoke Session)
```javascript
import { revokeSession } from './utils/sessionHelpers.js';

await revokeSession(jwtId);
```

### 4. Refresh Token
```javascript
import { refreshSession } from './utils/sessionHelpers.js';

// Revokes old session and creates new one
const { token, session, expiresAt } = await refreshSession(
  oldJwtId,
  user,
  options
);
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login and create session |
| POST | `/api/auth/logout` | Logout (revoke current session) |
| POST | `/api/auth/logout-all` | Logout from all devices |
| POST | `/api/auth/refresh` | Refresh token (new session) |
| GET | `/api/auth/verify` | Verify token validity |
| GET | `/api/auth/sessions` | Get all active sessions |
| DELETE | `/api/auth/sessions/:id` | Revoke specific session |

## Security Features

1. **Unique JWT IDs**: Each token has a unique identifier
2. **Session Tracking**: All sessions are tracked in database
3. **Revocation Support**: Sessions can be revoked instantly
4. **Automatic Cleanup**: Expired sessions are automatically deleted
5. **Device Tracking**: Track IP, user agent, and device info
6. **Multi-device Support**: Users can have multiple active sessions
7. **Logout from All**: Ability to revoke all sessions at once

## Best Practices

### Session Expiration
```javascript
// Short-lived tokens (15 minutes)
expiresIn: 15 * 60

// Standard tokens (24 hours)
expiresIn: 24 * 60 * 60

// Long-lived tokens (30 days)
expiresIn: 30 * 24 * 60 * 60
```

### Regular Cleanup
Schedule cleanup tasks to run periodically:
```javascript
import { cleanupSessions } from './utils/sessionHelpers.js';

// Run daily
setInterval(async () => {
  const stats = await cleanupSessions();
  console.log('Cleanup stats:', stats);
}, 24 * 60 * 60 * 1000);
```

### Security Recommendations
1. Use HTTPS to protect tokens in transit
2. Set reasonable expiration times
3. Implement refresh token rotation
4. Track suspicious login patterns
5. Allow users to view/manage their active sessions
6. Implement rate limiting on authentication endpoints
