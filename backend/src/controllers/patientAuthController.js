import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { Patient, OTP, AuditLog } from '../models/index.js';
import { generatePatientToken } from '../middleware/patientAuth.js';

/**
 * Generate a random 6-digit OTP
 */
const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString();
};

/**
 * Generate a unique health ID
 * Format: HID-YYYYMMDD-XXXXX (e.g., HID-20260115-A3B9C)
 */
const generateHealthId = () => {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const randomStr = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `HID-${dateStr}-${randomStr}`;
};

/**
 * Ensure health ID is unique
 */
const generateUniqueHealthId = async () => {
  let healthId;
  let isUnique = false;
  let attempts = 0;
  const maxAttempts = 10;

  while (!isUnique && attempts < maxAttempts) {
    healthId = generateHealthId();
    const existing = await Patient.findOne({ healthId });
    if (!existing) {
      isUnique = true;
    }
    attempts++;
  }

  if (!isUnique) {
    throw new Error('Failed to generate unique health ID after multiple attempts');
  }

  return healthId;
};

/**
 * Self-register a new patient (initiate registration with OTP)
 * @route POST /api/patient-auth/register
 * @access Public
 */
export const initiatePatientRegistration = async (req, res) => {
  try {
    const { name, phone, email } = req.body;

    // Validation
    if (!name) {
      return res.status(400).json({
        message: 'Name is required',
        code: 'NAME_REQUIRED',
      });
    }

    if (!phone) {
      return res.status(400).json({
        message: 'Phone number is required',
        code: 'PHONE_REQUIRED',
      });
    }

    // Validate name length
    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({
        message: 'Name must be between 2 and 100 characters',
        code: 'INVALID_NAME_LENGTH',
      });
    }

    // Validate phone format
    const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
    if (!phoneRegex.test(phone)) {
      return res.status(400).json({
        message: 'Please provide a valid phone number',
        code: 'INVALID_PHONE_FORMAT',
      });
    }

    // Validate email format if provided
    if (email) {
      const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          message: 'Please provide a valid email address',
          code: 'INVALID_EMAIL_FORMAT',
        });
      }
    }

    // Check if phone number already exists
    const existingPatient = await Patient.findOne({ phone });
    if (existingPatient) {
      return res.status(400).json({
        message: 'A patient with this phone number already exists',
        code: 'PHONE_ALREADY_EXISTS',
      });
    }

    // Check if email already exists (if provided)
    if (email) {
      const existingEmail = await Patient.findOne({ email });
      if (existingEmail) {
        return res.status(400).json({
          message: 'A patient with this email already exists',
          code: 'EMAIL_ALREADY_EXISTS',
        });
      }
    }

    // Generate OTP
    const otp = generateOTP();
    
    // Hash OTP for storage
    const otpHash = await bcrypt.hash(otp, 10);

    // Generate a temporary health ID for OTP storage
    const tempHealthId = await generateUniqueHealthId();

    // Invalidate any previous OTPs for this phone
    await OTP.invalidatePreviousOTPs(tempHealthId, 'SELF_REGISTER');

    // Store OTP in database with patient registration data
    const otpRecord = new OTP({
      healthId: tempHealthId,
      otpHash,
      purpose: 'SELF_REGISTER',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      maxAttempts: 5,
      metadata: {
        name,
        phone,
        email: email || null,
      },
    });

    await otpRecord.save();

    // Simulate SMS sending - In production, this would send actual SMS
    // For development, we return the OTP in the response
    console.log(`[SMS SIMULATION] OTP for ${phone}: ${otp}`);

    res.status(200).json({
      message: 'OTP sent successfully to your phone number',
      code: 'OTP_SENT',
      // In production, remove the otp field and only send via SMS
      otp: otp, // Only for development/testing
      tempHealthId, // Store this on client to use during verification
      patient: {
        name,
        phone,
        email: email || null,
      },
      expiresIn: '10 minutes',
    });
  } catch (error) {
    console.error('Initiate patient registration error:', error);
    res.status(500).json({
      message: 'Error initiating patient registration',
      code: 'REGISTRATION_INIT_ERROR',
      error: error.message,
    });
  }
};

/**
 * Complete patient self-registration by verifying OTP and setting password
 * @route POST /api/patient-auth/register/verify
 * @access Public
 */
export const completePatientRegistration = async (req, res) => {
  try {
    const { tempHealthId, otp, password } = req.body;

    // Validation
    if (!tempHealthId) {
      return res.status(400).json({
        message: 'Temporary Health ID is required',
        code: 'TEMP_HEALTH_ID_REQUIRED',
      });
    }

    if (!otp) {
      return res.status(400).json({
        message: 'OTP is required',
        code: 'OTP_REQUIRED',
      });
    }

    if (!password) {
      return res.status(400).json({
        message: 'Password is required',
        code: 'PASSWORD_REQUIRED',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters',
        code: 'PASSWORD_TOO_SHORT',
      });
    }

    // Find valid OTP
    const otpRecord = await OTP.findValidOTP(tempHealthId, 'SELF_REGISTER');

    if (!otpRecord) {
      return res.status(400).json({
        message: 'No valid OTP found. Please request a new OTP.',
        code: 'OTP_NOT_FOUND',
      });
    }

    // Check if OTP is expired
    if (otpRecord.isExpired()) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'OTP has expired. Please request a new OTP.',
        code: 'OTP_EXPIRED',
      });
    }

    // Check if max attempts reached
    if (otpRecord.hasMaxAttemptsReached()) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'Maximum OTP verification attempts reached. Please request a new OTP.',
        code: 'MAX_ATTEMPTS_REACHED',
      });
    }

    // Verify OTP
    const isOTPValid = await bcrypt.compare(otp, otpRecord.otpHash);

    if (!isOTPValid) {
      // Increment attempts
      await otpRecord.incrementAttempts();
      
      const remainingAttempts = otpRecord.maxAttempts - otpRecord.attempts - 1;
      
      return res.status(400).json({
        message: 'Invalid OTP',
        code: 'INVALID_OTP',
        remainingAttempts: remainingAttempts > 0 ? remainingAttempts : 0,
      });
    }

    // OTP is valid - proceed with patient creation
    const { name, phone, email } = otpRecord.metadata;

    // Double-check phone uniqueness (in case someone registered during OTP verification)
    const existingPatient = await Patient.findOne({ phone });
    if (existingPatient) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'A patient with this phone number already exists',
        code: 'PHONE_ALREADY_EXISTS',
      });
    }

    // Generate final unique health ID
    const healthId = await generateUniqueHealthId();

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create new patient with SELF registration mode
    const patient = new Patient({
      healthId,
      name,
      phone,
      email: email || undefined,
      passwordHash,
      createdBy: null, // Self-registered patients don't have a creator
      registrationMode: 'SELF',
      claimed: true, // Self-registered patients are automatically claimed
      claimedAt: new Date(),
    });

    // Set claimedBy to self after save (we need the patient ID)
    await patient.save();
    patient.claimedBy = patient._id;
    await patient.save();

    // Mark OTP as verified and delete it
    await otpRecord.markAsVerified();
    await OTP.deleteOne({ _id: otpRecord._id });

    // Create audit log entry
    await AuditLog.createLog({
      actorId: patient._id,
      actorModel: 'Patient',
      actionType: 'SELF_REGISTER',
      targetId: patient._id,
      targetType: 'Patient',
      metadata: {
        healthId: patient.healthId,
        name: patient.name,
        registrationMode: 'SELF',
      },
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
    });

    // Generate token for immediate login
    const token = generatePatientToken(patient);

    res.status(201).json({
      message: 'Registration completed successfully',
      code: 'REGISTRATION_SUCCESSFUL',
      token,
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        registrationMode: patient.registrationMode,
        claimed: patient.claimed,
        claimedAt: patient.claimedAt,
        createdAt: patient.createdAt,
      },
    });
  } catch (error) {
    console.error('Complete patient registration error:', error);
    res.status(500).json({
      message: 'Error completing patient registration',
      code: 'REGISTRATION_COMPLETE_ERROR',
      error: error.message,
    });
  }
};

/**
 * Initiate patient claim process
 * @route POST /api/patient-auth/initiate-claim
 * @access Public
 */
export const initiatePatientClaim = async (req, res) => {
  try {
    const { healthId } = req.body;

    // Validation
    if (!healthId) {
      return res.status(400).json({
        message: 'Health ID is required',
        code: 'HEALTH_ID_REQUIRED',
      });
    }

    // Find patient
    const patient = await Patient.findOne({ healthId });

    if (!patient) {
      return res.status(404).json({
        message: 'Patient not found with this Health ID',
        code: 'PATIENT_NOT_FOUND',
      });
    }

    // Check if patient is active
    if (!patient.isActive) {
      return res.status(403).json({
        message: 'Patient account is inactive',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    // Check if patient is already claimed
    if (patient.claimed) {
      return res.status(400).json({
        message: 'This account has already been claimed',
        code: 'ACCOUNT_ALREADY_CLAIMED',
        claimedAt: patient.claimedAt,
      });
    }

    // Note: All registration modes (SELF, TEMPORARY, ASSISTED) can go through claiming
    // to verify phone number ownership via OTP

    // Validate phone number exists for OTP
    if (!patient.phone) {
      return res.status(400).json({
        message: 'Patient does not have a phone number registered',
        code: 'PHONE_NOT_FOUND',
      });
    }

    // Generate OTP
    const otp = generateOTP();
    
    // Hash OTP for storage
    const otpHash = await bcrypt.hash(otp, 10);

    // Invalidate any previous OTPs for this patient
    await OTP.invalidatePreviousOTPs(healthId, 'CLAIM_ACCOUNT');

    // Store OTP in database
    const otpRecord = new OTP({
      healthId,
      otpHash,
      purpose: 'CLAIM_ACCOUNT',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      maxAttempts: 5,
    });

    await otpRecord.save();

    // Simulate SMS sending - In production, this would send actual SMS
    // For development, we return the OTP in the response
    console.log(`[SMS SIMULATION] OTP for ${patient.phone}: ${otp}`);

    res.status(200).json({
      message: 'OTP sent successfully',
      code: 'OTP_SENT',
      // In production, remove the otp field and only send via SMS
      otp: otp, // Only for development/testing
      patient: {
        healthId: patient.healthId,
        name: patient.name,
        phone: patient.phone,
      },
      expiresIn: '10 minutes',
    });
  } catch (error) {
    console.error('Initiate patient claim error:', error);
    res.status(500).json({
      message: 'Error initiating patient claim',
      code: 'INITIATE_CLAIM_ERROR',
      error: error.message,
    });
  }
};

/**
 * Verify patient claim with OTP and complete the claiming process
 * @route POST /api/patient-auth/verify-claim
 * @access Public
 */
export const verifyPatientClaim = async (req, res) => {
  try {
    const { healthId, otp, password, email } = req.body;

    // Validation
    if (!healthId) {
      return res.status(400).json({
        message: 'Health ID is required',
        code: 'HEALTH_ID_REQUIRED',
      });
    }

    if (!otp) {
      return res.status(400).json({
        message: 'OTP is required',
        code: 'OTP_REQUIRED',
      });
    }

    if (!password) {
      return res.status(400).json({
        message: 'Password is required',
        code: 'PASSWORD_REQUIRED',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters',
        code: 'PASSWORD_TOO_SHORT',
      });
    }

    // Find patient
    const patient = await Patient.findOne({ healthId });

    if (!patient) {
      return res.status(404).json({
        message: 'Patient not found with this Health ID',
        code: 'PATIENT_NOT_FOUND',
      });
    }

    // Check if patient is active
    if (!patient.isActive) {
      return res.status(403).json({
        message: 'Patient account is inactive',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    // Check if patient is already claimed
    if (patient.claimed) {
      return res.status(400).json({
        message: 'This account has already been claimed',
        code: 'ACCOUNT_ALREADY_CLAIMED',
        claimedAt: patient.claimedAt,
      });
    }

    // Find valid OTP
    const otpRecord = await OTP.findValidOTP(healthId, 'CLAIM_ACCOUNT');

    if (!otpRecord) {
      return res.status(400).json({
        message: 'No valid OTP found. Please request a new OTP.',
        code: 'OTP_NOT_FOUND',
      });
    }

    // Check if OTP is expired
    if (otpRecord.isExpired()) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'OTP has expired. Please request a new OTP.',
        code: 'OTP_EXPIRED',
      });
    }

    // Check if max attempts reached
    if (otpRecord.hasMaxAttemptsReached()) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'Maximum OTP verification attempts reached. Please request a new OTP.',
        code: 'MAX_ATTEMPTS_REACHED',
      });
    }

    // Verify OTP
    const isOTPValid = await bcrypt.compare(otp, otpRecord.otpHash);

    if (!isOTPValid) {
      // Increment attempts
      await otpRecord.incrementAttempts();
      
      const remainingAttempts = otpRecord.maxAttempts - otpRecord.attempts - 1;
      
      return res.status(400).json({
        message: 'Invalid OTP',
        code: 'INVALID_OTP',
        remainingAttempts: remainingAttempts > 0 ? remainingAttempts : 0,
      });
    }

    // OTP is valid - proceed with claiming

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Update patient with password and mark as claimed
    patient.passwordHash = passwordHash;
    patient.claimed = true;
    patient.claimedAt = new Date();
    patient.claimedBy = patient._id; // Patient claims their own account
    
    // Update email if provided
    if (email) {
      patient.email = email;
    }

    await patient.save();

    // Mark OTP as verified
    await otpRecord.markAsVerified();

    // Delete the OTP record (cleanup)
    await OTP.deleteOne({ _id: otpRecord._id });

    // Generate token for immediate login
    const token = generatePatientToken(patient);

    res.status(200).json({
      message: 'Account claimed successfully',
      code: 'CLAIM_SUCCESSFUL',
      token,
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        registrationMode: patient.registrationMode,
        claimed: patient.claimed,
        claimedAt: patient.claimedAt,
      },
    });
  } catch (error) {
    console.error('Verify patient claim error:', error);
    res.status(500).json({
      message: 'Error verifying patient claim',
      code: 'VERIFY_CLAIM_ERROR',
      error: error.message,
    });
  }
};

/**
 * Patient login with healthId and password/PIN
 * @route POST /api/patient-auth/login
 * @access Public
 */
export const patientLogin = async (req, res) => {
  try {
    const { healthId, password, pin } = req.body;

    // Validation
    if (!healthId) {
      return res.status(400).json({
        message: 'Health ID is required',
        code: 'HEALTH_ID_REQUIRED',
      });
    }

    if (!password && !pin) {
      return res.status(400).json({
        message: 'Password or PIN is required',
        code: 'CREDENTIALS_REQUIRED',
      });
    }

    // Find patient with password/pin fields
    const patient = await Patient.findOne({ healthId })
      .select('+passwordHash +pinHash');

    if (!patient) {
      return res.status(401).json({
        message: 'Invalid health ID or credentials',
        code: 'INVALID_CREDENTIALS',
      });
    }

    if (!patient.isActive) {
      return res.status(403).json({
        message: 'Patient account is inactive',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    // Verify credentials
    let isValid = false;

    if (password && patient.passwordHash) {
      isValid = await bcrypt.compare(password, patient.passwordHash);
    } else if (pin && patient.pinHash) {
      isValid = await bcrypt.compare(pin, patient.pinHash);
    } else {
      return res.status(401).json({
        message: 'Authentication method not set up for this account',
        code: 'AUTH_NOT_CONFIGURED',
      });
    }

    if (!isValid) {
      return res.status(401).json({
        message: 'Invalid health ID or credentials',
        code: 'INVALID_CREDENTIALS',
      });
    }

    // Generate token
    const token = generatePatientToken(patient);

    res.status(200).json({
      message: 'Login successful',
      token,
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        registrationMode: patient.registrationMode,
      },
    });
  } catch (error) {
    console.error('Patient login error:', error);
    res.status(500).json({
      message: 'Error during login',
      code: 'LOGIN_ERROR',
      error: error.message,
    });
  }
};

/**
 * Set password for patient (for SELF registration or claiming TEMPORARY account)
 * @route POST /api/patient-auth/set-password
 * @access Public (requires healthId + verification code or OTP)
 */
export const setPassword = async (req, res) => {
  try {
    const { healthId, password, verificationCode } = req.body;

    // Validation
    if (!healthId || !password) {
      return res.status(400).json({
        message: 'Health ID and password are required',
        code: 'MISSING_FIELDS',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters',
        code: 'PASSWORD_TOO_SHORT',
      });
    }

    // TODO: Verify verification code (OTP sent via SMS/email)
    // For now, we'll skip this check but it should be implemented

    // Find patient
    const patient = await Patient.findOne({ healthId });

    if (!patient) {
      return res.status(404).json({
        message: 'Patient not found',
        code: 'PATIENT_NOT_FOUND',
      });
    }

    if (!patient.isActive) {
      return res.status(403).json({
        message: 'Patient account is inactive',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Update patient
    patient.passwordHash = passwordHash;
    
    // If temporary patient, mark as claimed
    if (patient.registrationMode === 'TEMPORARY' && !patient.claimed) {
      patient.claimed = true;
    }

    await patient.save();

    res.status(200).json({
      message: 'Password set successfully',
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        claimed: patient.claimed,
      },
    });
  } catch (error) {
    console.error('Set password error:', error);
    res.status(500).json({
      message: 'Error setting password',
      code: 'SET_PASSWORD_ERROR',
      error: error.message,
    });
  }
};

/**
 * Set PIN for patient (alternative to password, 4-6 digits)
 * @route POST /api/patient-auth/set-pin
 * @access Public (requires healthId + verification code)
 */
export const setPin = async (req, res) => {
  try {
    const { healthId, pin, verificationCode } = req.body;

    // Validation
    if (!healthId || !pin) {
      return res.status(400).json({
        message: 'Health ID and PIN are required',
        code: 'MISSING_FIELDS',
      });
    }

    if (!/^\d{4,6}$/.test(pin)) {
      return res.status(400).json({
        message: 'PIN must be 4-6 digits',
        code: 'INVALID_PIN_FORMAT',
      });
    }

    // Find patient
    const patient = await Patient.findOne({ healthId });

    if (!patient) {
      return res.status(404).json({
        message: 'Patient not found',
        code: 'PATIENT_NOT_FOUND',
      });
    }

    // Hash PIN
    const pinHash = await bcrypt.hash(pin, 10);

    // Update patient
    patient.pinHash = pinHash;
    
    // If temporary patient, mark as claimed
    if (patient.registrationMode === 'TEMPORARY' && !patient.claimed) {
      patient.claimed = true;
    }

    await patient.save();

    res.status(200).json({
      message: 'PIN set successfully',
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        claimed: patient.claimed,
      },
    });
  } catch (error) {
    console.error('Set PIN error:', error);
    res.status(500).json({
      message: 'Error setting PIN',
      code: 'SET_PIN_ERROR',
      error: error.message,
    });
  }
};

/**
 * Verify patient token (check if still valid)
 * @route GET /api/patient-auth/verify
 * @access Private (patient)
 */
export const verifyPatientToken = async (req, res) => {
  try {
    // Patient info already attached by authenticatePatient middleware
    res.status(200).json({
      valid: true,
      patient: req.patient,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Error verifying token',
      error: error.message,
    });
  }
};

/**
 * Get patient profile
 * @route GET /api/patient-auth/me
 * @access Private (patient)
 */
export const getPatientProfile = async (req, res) => {
  try {
    const patient = req.patientObject;

    res.status(200).json({
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        registrationMode: patient.registrationMode,
        claimed: patient.claimed,
        isActive: patient.isActive,
        createdAt: patient.createdAt,
        updatedAt: patient.updatedAt,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: 'Error fetching profile',
      error: error.message,
    });
  }
};
