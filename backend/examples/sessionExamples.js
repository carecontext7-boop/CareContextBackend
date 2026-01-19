/**
 * Session Model Usage Examples
 * 
 * This file demonstrates how to use the Session model and authentication flow.
 * These are examples only - the actual implementation is in the controllers.
 */

import { User, Session } from '../src/models/index.js';
import {
  createSession,
  verifyToken,
  revokeSession,
  revokeAllUserSessions,
  getActiveSessions,
  refreshSession,
  cleanupSessions,
} from '../src/utils/sessionHelpers.js';
import { hashPassword, comparePassword } from '../src/utils/userHelpers.js';

// ============================================
// Example 1: User Login (Create Session)
// ============================================
async function loginExample(email, password) {
  try {
    // Find user with password
    const user = await User.findOne({ email }).select('+passwordHash');
    
    if (!user) {
      console.log('User not found');
      return null;
    }

    // Verify password
    const isValid = await comparePassword(password, user.passwordHash);
    
    if (!isValid) {
      console.log('Invalid password');
      return null;
    }

    // Check if user is active
    if (!user.isActive) {
      console.log('User account is deactivated');
      return null;
    }

    // Create session and token
    const { token, session, expiresAt } = await createSession(user, {
      ipAddress: '192.168.1.1',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)...',
      deviceInfo: 'Desktop',
      expiresIn: 24 * 60 * 60, // 24 hours
    });

    console.log('Login successful!');
    console.log('Token:', token);
    console.log('Expires at:', expiresAt);
    console.log('Session ID:', session._id);

    return { token, session, expiresAt };
  } catch (error) {
    console.error('Login error:', error.message);
    return null;
  }
}

// ============================================
// Example 2: Verify Token
// ============================================
async function verifyTokenExample(token) {
  try {
    const { decoded, session } = await verifyToken(token);

    console.log('Token is valid!');
    console.log('User ID:', decoded.userId);
    console.log('Email:', decoded.email);
    console.log('Role:', decoded.role);
    console.log('Session expires:', session.expiresAt);

    return { decoded, session };
  } catch (error) {
    console.error('Token verification failed:', error.message);
    return null;
  }
}

// ============================================
// Example 3: Logout (Revoke Session)
// ============================================
async function logoutExample(token) {
  try {
    const { decoded } = await verifyToken(token);
    await revokeSession(decoded.jwtId);

    console.log('Logout successful - session revoked');
  } catch (error) {
    console.error('Logout error:', error.message);
  }
}

// ============================================
// Example 4: Logout from All Devices
// ============================================
async function logoutAllExample(userId) {
  try {
    const result = await revokeAllUserSessions(userId);

    console.log(`Logged out from all devices`);
    console.log(`Sessions revoked: ${result.modifiedCount}`);
  } catch (error) {
    console.error('Logout all error:', error.message);
  }
}

// ============================================
// Example 5: Get Active Sessions
// ============================================
async function getActiveSessionsExample(userId) {
  try {
    const sessions = await getActiveSessions(userId);

    console.log(`Found ${sessions.length} active sessions:`);
    sessions.forEach((session, index) => {
      console.log(`\nSession ${index + 1}:`);
      console.log(`  Created: ${session.createdAt}`);
      console.log(`  Expires: ${session.expiresAt}`);
      console.log(`  Device: ${session.deviceInfo}`);
      console.log(`  IP: ${session.ipAddress}`);
    });

    return sessions;
  } catch (error) {
    console.error('Error fetching sessions:', error.message);
  }
}

// ============================================
// Example 6: Refresh Token
// ============================================
async function refreshTokenExample(oldToken) {
  try {
    // Verify old token
    const { decoded } = await verifyToken(oldToken);

    // Get user
    const user = await User.findById(decoded.userId);

    if (!user) {
      console.log('User not found');
      return null;
    }

    // Refresh session (revokes old, creates new)
    const { token, session, expiresAt } = await refreshSession(
      decoded.jwtId,
      user,
      {
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0...',
        deviceInfo: 'Desktop',
        expiresIn: 24 * 60 * 60,
      }
    );

    console.log('Token refreshed successfully!');
    console.log('New token:', token);
    console.log('New expiration:', expiresAt);

    return { token, session, expiresAt };
  } catch (error) {
    console.error('Refresh error:', error.message);
    return null;
  }
}

// ============================================
// Example 7: Create Session Manually
// ============================================
async function createSessionManually(userId) {
  try {
    const { v4: uuidv4 } = await import('uuid');
    
    const jwtId = uuidv4();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const session = new Session({
      userId,
      jwtId,
      expiresAt,
      ipAddress: '192.168.1.1',
      userAgent: 'Mozilla/5.0...',
      deviceInfo: 'Desktop',
    });

    await session.save();

    console.log('Session created manually');
    console.log('JWT ID:', jwtId);
    console.log('Expires at:', expiresAt);

    return session;
  } catch (error) {
    console.error('Error creating session:', error.message);
  }
}

// ============================================
// Example 8: Check Session Validity
// ============================================
async function checkSessionValidityExample(jwtId) {
  try {
    const session = await Session.findByJwtId(jwtId);

    if (!session) {
      console.log('Session not found');
      return false;
    }

    console.log('Session found!');
    console.log('Revoked:', session.revoked);
    console.log('Expired:', session.isExpired);
    console.log('Valid:', session.isValid);

    return session.isValid;
  } catch (error) {
    console.error('Error checking session:', error.message);
    return false;
  }
}

// ============================================
// Example 9: Revoke Specific Session
// ============================================
async function revokeSpecificSessionExample(sessionId, requestingUserId) {
  try {
    const session = await Session.findById(sessionId);

    if (!session) {
      console.log('Session not found');
      return;
    }

    // Verify ownership
    if (session.userId.toString() !== requestingUserId) {
      console.log('Unauthorized - session belongs to different user');
      return;
    }

    await session.revoke();
    console.log('Session revoked successfully');
  } catch (error) {
    console.error('Error revoking session:', error.message);
  }
}

// ============================================
// Example 10: Cleanup Old Sessions
// ============================================
async function cleanupSessionsExample() {
  try {
    const stats = await cleanupSessions();

    console.log('Session cleanup completed:');
    console.log(`  Expired sessions deleted: ${stats.expiredDeleted}`);
    console.log(`  Old revoked sessions deleted: ${stats.revokedDeleted}`);
    console.log(`  Total deleted: ${stats.totalDeleted}`);

    return stats;
  } catch (error) {
    console.error('Cleanup error:', error.message);
  }
}

// ============================================
// Example 11: Complete Login-to-Logout Flow
// ============================================
async function completeAuthFlowExample() {
  try {
    console.log('\n=== Complete Authentication Flow ===\n');

    // 1. User registration
    console.log('1. Creating user...');
    const passwordHash = await hashPassword('SecurePassword123!');
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      passwordHash,
      role: 'DOCTOR',
    });
    await user.save();
    console.log('   User created:', user.email);

    // 2. Login
    console.log('\n2. Logging in...');
    const loginResult = await loginExample('test@example.com', 'SecurePassword123!');
    const { token } = loginResult;
    console.log('   Login successful');

    // 3. Verify token
    console.log('\n3. Verifying token...');
    await verifyTokenExample(token);

    // 4. Get active sessions
    console.log('\n4. Getting active sessions...');
    await getActiveSessionsExample(user._id);

    // 5. Create another session (login from another device)
    console.log('\n5. Logging in from another device...');
    await loginExample('test@example.com', 'SecurePassword123!');

    // 6. Check all sessions again
    console.log('\n6. Checking all sessions now...');
    const sessions = await getActiveSessionsExample(user._id);

    // 7. Revoke one session
    console.log('\n7. Revoking one session...');
    await revokeSpecificSessionExample(sessions[0]._id, user._id.toString());

    // 8. Logout from all devices
    console.log('\n8. Logging out from all devices...');
    await logoutAllExample(user._id);

    // 9. Try to verify token (should fail)
    console.log('\n9. Trying to verify revoked token...');
    await verifyTokenExample(token);

    // 10. Cleanup
    console.log('\n10. Cleaning up...');
    await user.deleteOne();
    console.log('    Test user deleted');

  } catch (error) {
    console.error('Flow error:', error.message);
  }
}

// ============================================
// Example 12: Monitor User Sessions
// ============================================
async function monitorUserSessionsExample(userId) {
  try {
    const sessions = await Session.find({ userId }).sort({ createdAt: -1 });

    console.log(`\n=== Session History for User ${userId} ===\n`);
    console.log(`Total sessions: ${sessions.length}`);

    const active = sessions.filter(s => s.isValid).length;
    const revoked = sessions.filter(s => s.revoked).length;
    const expired = sessions.filter(s => s.isExpired && !s.revoked).length;

    console.log(`Active: ${active}`);
    console.log(`Revoked: ${revoked}`);
    console.log(`Expired: ${expired}`);

    console.log('\nRecent sessions:');
    sessions.slice(0, 5).forEach((session, index) => {
      console.log(`\n${index + 1}. ${session.deviceInfo || 'Unknown'}`);
      console.log(`   Created: ${session.createdAt}`);
      console.log(`   Status: ${session.isValid ? 'Active' : session.revoked ? 'Revoked' : 'Expired'}`);
      console.log(`   IP: ${session.ipAddress || 'Unknown'}`);
    });

  } catch (error) {
    console.error('Monitor error:', error.message);
  }
}

// Export examples
export {
  loginExample,
  verifyTokenExample,
  logoutExample,
  logoutAllExample,
  getActiveSessionsExample,
  refreshTokenExample,
  createSessionManually,
  checkSessionValidityExample,
  revokeSpecificSessionExample,
  cleanupSessionsExample,
  completeAuthFlowExample,
  monitorUserSessionsExample,
};
