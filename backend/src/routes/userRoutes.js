import express from 'express';
import {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  getUsersByRole,
} from '../controllers/userController.js';
// import { authenticate } from '../middleware/auth.js'; // Uncomment when you want to protect routes

const router = express.Router();

/**
 * @route   POST /api/users
 * @desc    Create a new user
 * @access  Public (change to protected with authenticate middleware)
 */
router.post('/', createUser);

/**
 * @route   GET /api/users
 * @desc    Get all users (with optional filters)
 * @access  Public
 */
router.get('/', getAllUsers);

/**
 * @route   GET /api/users/role/:role
 * @desc    Get users by role
 * @access  Public
 */
router.get('/role/:role', getUsersByRole);

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID
 * @access  Public
 */
router.get('/:id', getUserById);

/**
 * @route   PUT /api/users/:id
 * @desc    Update user
 * @access  Public
 */
router.put('/:id', updateUser);

/**
 * @route   DELETE /api/users/:id
 * @desc    Soft delete user (deactivate)
 * @access  Public
 */
router.delete('/:id', deleteUser);

export default router;
