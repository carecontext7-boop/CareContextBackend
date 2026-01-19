import { User } from '../models/index.js';
import { hashPassword, comparePassword, sanitizeUser } from '../utils/userHelpers.js';

/**
 * Create a new user
 * @route POST /api/users
 */
export const createUser = async (req, res) => {
  try {
    const { name, email, password, role, orgId } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    // Hash the password
    const passwordHash = await hashPassword(password);

    // Create new user
    const user = new User({
      name,
      email,
      passwordHash,
      role: role || 'DOCTOR',
      orgId: orgId || null,
    });

    await user.save();

    // Return sanitized user data
    res.status(201).json({
      message: 'User created successfully',
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ message: 'Error creating user', error: error.message });
  }
};

/**
 * Get all users
 * @route GET /api/users
 */
export const getAllUsers = async (req, res) => {
  try {
    const { role, isActive, orgId } = req.query;
    
    // Build query
    const query = {};
    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (orgId) query.orgId = orgId;

    const users = await User.find(query).select('-passwordHash');
    
    res.status(200).json({
      count: users.length,
      users,
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Error fetching users', error: error.message });
  }
};

/**
 * Get user by ID
 * @route GET /api/users/:id
 */
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({ user });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ message: 'Error fetching user', error: error.message });
  }
};

/**
 * Update user
 * @route PUT /api/users/:id
 */
export const updateUser = async (req, res) => {
  try {
    const { name, email, role, orgId, isActive } = req.body;
    
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Update fields
    if (name) user.name = name;
    if (email) user.email = email;
    if (role) user.role = role;
    if (orgId !== undefined) user.orgId = orgId;
    if (isActive !== undefined) user.isActive = isActive;

    await user.save();

    res.status(200).json({
      message: 'User updated successfully',
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ message: 'Error updating user', error: error.message });
  }
};

/**
 * Delete user (soft delete - set isActive to false)
 * @route DELETE /api/users/:id
 */
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Soft delete
    user.isActive = false;
    await user.save();

    res.status(200).json({ message: 'User deactivated successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ message: 'Error deleting user', error: error.message });
  }
};

/**
 * Get users by role
 * @route GET /api/users/role/:role
 */
export const getUsersByRole = async (req, res) => {
  try {
    const { role } = req.params;
    const users = await User.findByRole(role);
    
    res.status(200).json({
      count: users.length,
      users,
    });
  } catch (error) {
    console.error('Error fetching users by role:', error);
    res.status(500).json({ message: 'Error fetching users by role', error: error.message });
  }
};
