/**
 * User Model Usage Examples
 * 
 * This file demonstrates how to use the User model in your application.
 * These are examples only - do not run this file directly.
 */

import { User } from '../src/models/index.js';
import { hashPassword, comparePassword } from '../src/utils/userHelpers.js';

// ============================================
// Example 1: Create a new user
// ============================================
async function createUserExample() {
  try {
    const passwordHash = await hashPassword('SecurePassword123!');
    
    const user = new User({
      name: 'Dr. Sarah Johnson',
      email: 'sarah.johnson@hospital.com',
      passwordHash,
      role: 'DOCTOR',
      orgId: null, // Optional
    });

    await user.save();
    console.log('User created:', user.displayInfo);
  } catch (error) {
    console.error('Error creating user:', error.message);
  }
}

// ============================================
// Example 2: Create an admin user
// ============================================
async function createAdminExample() {
  try {
    const passwordHash = await hashPassword('AdminPass123!');
    
    const admin = new User({
      name: 'John Admin',
      email: 'admin@hospital.com',
      passwordHash,
      role: 'ADMIN',
      orgId: '507f1f77bcf86cd799439011',
    });

    await admin.save();
    console.log('Admin created:', admin.displayInfo);
  } catch (error) {
    console.error('Error creating admin:', error.message);
  }
}

// ============================================
// Example 3: Find user by email and verify password
// ============================================
async function loginExample(email, password) {
  try {
    // Find user and explicitly include password
    const user = await User.findOne({ email }).select('+passwordHash');
    
    if (!user) {
      console.log('User not found');
      return null;
    }

    // Check if user is active
    if (!user.isActive) {
      console.log('User account is deactivated');
      return null;
    }

    // Compare passwords
    const isMatch = await comparePassword(password, user.passwordHash);
    
    if (!isMatch) {
      console.log('Invalid password');
      return null;
    }

    console.log('Login successful:', user.displayInfo);
    return user;
  } catch (error) {
    console.error('Login error:', error.message);
    return null;
  }
}

// ============================================
// Example 4: Get all doctors
// ============================================
async function getAllDoctorsExample() {
  try {
    const doctors = await User.findByRole('DOCTOR');
    console.log(`Found ${doctors.length} doctors`);
    return doctors;
  } catch (error) {
    console.error('Error fetching doctors:', error.message);
  }
}

// ============================================
// Example 5: Update user information
// ============================================
async function updateUserExample(userId) {
  try {
    const user = await User.findById(userId);
    
    if (!user) {
      console.log('User not found');
      return;
    }

    user.name = 'Dr. Sarah Johnson-Smith';
    user.role = 'ADMIN';
    
    await user.save();
    console.log('User updated:', user.displayInfo);
  } catch (error) {
    console.error('Error updating user:', error.message);
  }
}

// ============================================
// Example 6: Soft delete (deactivate) user
// ============================================
async function deactivateUserExample(userId) {
  try {
    const user = await User.findById(userId);
    
    if (!user) {
      console.log('User not found');
      return;
    }

    user.isActive = false;
    await user.save();
    
    console.log('User deactivated successfully');
  } catch (error) {
    console.error('Error deactivating user:', error.message);
  }
}

// ============================================
// Example 7: Find all active users
// ============================================
async function getActiveUsersExample() {
  try {
    const activeUsers = await User.findActive();
    console.log(`Found ${activeUsers.length} active users`);
    return activeUsers;
  } catch (error) {
    console.error('Error fetching active users:', error.message);
  }
}

// ============================================
// Example 8: Check user permissions
// ============================================
async function checkPermissionsExample(userId) {
  try {
    const user = await User.findById(userId);
    
    if (!user) {
      console.log('User not found');
      return;
    }

    console.log(`User: ${user.name}`);
    console.log(`Is Admin: ${user.isAdmin()}`);
    console.log(`Is System Admin: ${user.isSysAdmin()}`);
    
    if (user.isSysAdmin()) {
      console.log('User has full system access');
    } else if (user.isAdmin()) {
      console.log('User has admin access to their organization');
    } else {
      console.log('User has standard access');
    }
  } catch (error) {
    console.error('Error checking permissions:', error.message);
  }
}

// ============================================
// Example 9: Find users by organization
// ============================================
async function getUsersByOrgExample(orgId) {
  try {
    const users = await User.find({ 
      orgId, 
      isActive: true 
    }).select('-passwordHash');
    
    console.log(`Found ${users.length} users in organization`);
    return users;
  } catch (error) {
    console.error('Error fetching users by org:', error.message);
  }
}

// ============================================
// Example 10: Bulk create users
// ============================================
async function bulkCreateUsersExample() {
  try {
    const usersData = [
      {
        name: 'Dr. Emily Brown',
        email: 'emily.brown@hospital.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'DOCTOR',
      },
      {
        name: 'Dr. Michael Chen',
        email: 'michael.chen@hospital.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'DOCTOR',
      },
      {
        name: 'Admin User',
        email: 'admin2@hospital.com',
        passwordHash: await hashPassword('AdminPass123!'),
        role: 'ADMIN',
      },
    ];

    const users = await User.insertMany(usersData);
    console.log(`Created ${users.length} users`);
    return users;
  } catch (error) {
    console.error('Error bulk creating users:', error.message);
  }
}

// Export examples for use in other files
export {
  createUserExample,
  createAdminExample,
  loginExample,
  getAllDoctorsExample,
  updateUserExample,
  deactivateUserExample,
  getActiveUsersExample,
  checkPermissionsExample,
  getUsersByOrgExample,
  bulkCreateUsersExample,
};
