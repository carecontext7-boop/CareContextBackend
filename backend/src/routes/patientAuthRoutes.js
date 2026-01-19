import express from 'express';
import {
  initiatePatientClaim,
  verifyPatientClaim,
  patientLogin,
  verifyPatientToken,
  getPatientProfile,
  initiatePatientRegistration,
  completePatientRegistration,
} from '../controllers/patientAuthController.js';
import { authenticatePatient } from '../middleware/patientAuth.js';

const router = express.Router();

/**
 * @route   POST /api/patient-auth/register
 * @desc    Self-register as a new patient (initiate registration with OTP)
 * @access  Public
 */
router.post('/register', initiatePatientRegistration);

/**
 * @route   POST /api/patient-auth/register/verify
 * @desc    Complete patient self-registration (verify OTP and set password)
 * @access  Public
 */
router.post('/register/verify', completePatientRegistration);

/**
 * @route   POST /api/patient-auth/initiate-claim
 * @desc    Initiate patient claim process (sends OTP)
 * @access  Public
 */
router.post('/initiate-claim', initiatePatientClaim);

/**
 * @route   POST /api/patient-auth/verify-claim
 * @desc    Verify OTP and complete patient claim (set password)
 * @access  Public
 */
router.post('/verify-claim', verifyPatientClaim);

/**
 * @route   POST /api/patient-auth/login
 * @desc    Patient login with healthId and password/PIN
 * @access  Public
 */
router.post('/login', patientLogin);

/**
 * @route   GET /api/patient-auth/verify
 * @desc    Verify patient token validity
 * @access  Private (patient)
 */
router.get('/verify', authenticatePatient, verifyPatientToken);

/**
 * @route   GET /api/patient-auth/me
 * @desc    Get patient profile
 * @access  Private (patient)
 */
router.get('/me', authenticatePatient, getPatientProfile);

export default router;
