# Healthcare API Contract

**Version:** 1.0.0  
**Base URL:** `/api`  
**Last Updated:** January 19, 2026

---

## Table of Contents

1. [Authentication & Authorization](#1-authentication--authorization)
2. [Patient Registration & Authentication](#2-patient-registration--authentication)
3. [User Management](#3-user-management)
4. [Patient Management](#4-patient-management)
5. [Consent Management](#5-consent-management)
6. [Visit Management](#6-visit-management)
7. [Medical Document Management](#7-medical-document-management)
8. [Timeline & Overview](#8-timeline--overview)
9. [Doctor-Specific Operations](#9-doctor-specific-operations)
10. [AI-Powered Features](#10-ai-powered-features)
11. [Common Data Models](#11-common-data-models)
12. [Error Handling](#12-error-handling)

---

## 1. Authentication & Authorization

### 1.1 User Login (Staff/Doctor)

**Endpoint:** `POST /api/auth/login`

**Access:** Public

**Description:** Authenticates healthcare staff (ADMIN, DOCTOR, SYS_ADMIN) and creates a session.

**Request Body:**
```json
{
  "email": "doctor@example.com",
  "password": "securePassword123"
}
```

**Success Response (200 OK):**
```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresAt": "2026-01-20T15:30:00.000Z",
  "sessionId": "60d5f8c9e5b3a72b8c8f8a1c",
  "user": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "name": "Dr. John Smith",
    "email": "doctor@example.com",
    "role": "DOCTOR",
    "isActive": true,
    "createdAt": "2025-12-01T10:00:00.000Z",
    "updatedAt": "2026-01-19T09:00:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Missing email or password
- `401 Unauthorized`: Invalid credentials
- `403 Forbidden`: Account deactivated or patient profile not claimed

---

### 1.2 User Logout

**Endpoint:** `POST /api/auth/logout`

**Access:** Protected (Requires valid JWT token)

**Description:** Revokes the current session.

**Headers:**
```
Authorization: Bearer <token>
```

**Success Response (200 OK):**
```json
{
  "message": "Logout successful"
}
```

---

### 1.3 Logout All Devices

**Endpoint:** `POST /api/auth/logout-all`

**Access:** Protected

**Description:** Revokes all sessions for the current user across all devices.

**Success Response (200 OK):**
```json
{
  "message": "Logged out from all devices",
  "sessionsRevoked": 3
}
```

---

### 1.4 Refresh Token

**Endpoint:** `POST /api/auth/refresh`

**Access:** Protected

**Description:** Refreshes the JWT token and creates a new session.

**Success Response (200 OK):**
```json
{
  "message": "Token refreshed successfully",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresAt": "2026-01-20T15:30:00.000Z",
  "sessionId": "60d5f8c9e5b3a72b8c8f8a1d"
}
```

---

### 1.5 Verify Token

**Endpoint:** `GET /api/auth/verify`

**Access:** Protected

**Description:** Verifies if the current token is valid.

**Success Response (200 OK):**
```json
{
  "valid": true,
  "userId": "60d5f8c9e5b3a72b8c8f8a1c",
  "email": "doctor@example.com",
  "role": "DOCTOR",
  "expiresAt": "2026-01-20T15:30:00.000Z"
}
```

**Error Response (401 Unauthorized):**
```json
{
  "valid": false,
  "message": "Token expired or invalid"
}
```

---

### 1.6 Get User Sessions

**Endpoint:** `GET /api/auth/sessions`

**Access:** Protected

**Description:** Retrieves all active sessions for the current user.

**Success Response (200 OK):**
```json
{
  "count": 2,
  "sessions": [
    {
      "id": "60d5f8c9e5b3a72b8c8f8a1c",
      "createdAt": "2026-01-19T10:00:00.000Z",
      "expiresAt": "2026-01-20T10:00:00.000Z",
      "deviceInfo": {
        "browser": "Chrome",
        "os": "Windows",
        "device": "Desktop"
      },
      "ipAddress": "192.168.1.100",
      "isCurrent": true
    },
    {
      "id": "60d5f8c9e5b3a72b8c8f8a1d",
      "createdAt": "2026-01-18T14:00:00.000Z",
      "expiresAt": "2026-01-19T14:00:00.000Z",
      "deviceInfo": {
        "browser": "Safari",
        "os": "iOS",
        "device": "Mobile"
      },
      "ipAddress": "192.168.1.105",
      "isCurrent": false
    }
  ]
}
```

---

### 1.7 Revoke Specific Session

**Endpoint:** `DELETE /api/auth/sessions/:sessionId`

**Access:** Protected

**Description:** Revokes a specific session by ID.

**URL Parameters:**
- `sessionId` (string, required): Session ID to revoke

**Success Response (200 OK):**
```json
{
  "message": "Session revoked successfully"
}
```

**Error Responses:**
- `404 Not Found`: Session not found
- `403 Forbidden`: Session does not belong to the user

---

## 2. Patient Registration & Authentication

### 2.1 Initiate Patient Self-Registration

**Endpoint:** `POST /api/patient-auth/register`

**Access:** Public

**Description:** Initiates patient self-registration by sending an OTP to the provided phone number.

**Request Body:**
```json
{
  "name": "Jane Doe",
  "phone": "+1234567890",
  "email": "jane.doe@example.com"
}
```

**Success Response (200 OK):**
```json
{
  "message": "OTP sent successfully",
  "healthId": "PAT-2026-001234",
  "expiresIn": 300
}
```

**Error Responses:**
- `400 Bad Request`: Missing required fields or invalid phone/email format
- `409 Conflict`: Phone or email already registered

---

### 2.2 Complete Patient Self-Registration

**Endpoint:** `POST /api/patient-auth/register/verify`

**Access:** Public

**Description:** Completes patient self-registration by verifying OTP and setting a password.

**Request Body:**
```json
{
  "phone": "+1234567890",
  "otp": "123456",
  "password": "securePassword123"
}
```

**Success Response (200 OK):**
```json
{
  "message": "Registration completed successfully",
  "patient": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe",
    "phone": "+1234567890",
    "email": "jane.doe@example.com",
    "registrationMode": "SELF",
    "claimed": true,
    "claimedAt": "2026-01-19T10:00:00.000Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400 Bad Request`: Invalid or expired OTP
- `404 Not Found`: Patient not found

---

### 2.3 Initiate Patient Claim

**Endpoint:** `POST /api/patient-auth/initiate-claim`

**Access:** Public

**Description:** Initiates patient claim process for admin-created patients by sending OTP.

**Request Body:**
```json
{
  "healthId": "PAT-2026-001234",
  "phone": "+1234567890"
}
```

**Success Response (200 OK):**
```json
{
  "message": "OTP sent successfully",
  "expiresIn": 300
}
```

**Error Responses:**
- `404 Not Found`: Patient not found or phone mismatch
- `400 Bad Request`: Patient already claimed

---

### 2.4 Verify Patient Claim

**Endpoint:** `POST /api/patient-auth/verify-claim`

**Access:** Public

**Description:** Completes patient claim by verifying OTP and setting password.

**Request Body:**
```json
{
  "healthId": "PAT-2026-001234",
  "phone": "+1234567890",
  "otp": "123456",
  "password": "securePassword123"
}
```

**Success Response (200 OK):**
```json
{
  "message": "Patient claimed successfully",
  "patient": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe",
    "claimed": true,
    "claimedAt": "2026-01-19T10:00:00.000Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### 2.5 Patient Login

**Endpoint:** `POST /api/patient-auth/login`

**Access:** Public

**Description:** Authenticates a patient using healthId and password/PIN.

**Request Body:**
```json
{
  "healthId": "PAT-2026-001234",
  "password": "securePassword123"
}
```

**Success Response (200 OK):**
```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "patient": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe",
    "phone": "+1234567890",
    "email": "jane.doe@example.com",
    "registrationMode": "SELF",
    "claimed": true
  }
}
```

**Error Responses:**
- `401 Unauthorized`: Invalid credentials
- `403 Forbidden`: Patient not claimed or inactive

---

### 2.6 Verify Patient Token

**Endpoint:** `GET /api/patient-auth/verify`

**Access:** Private (Patient)

**Description:** Verifies if the patient token is valid.

**Headers:**
```
Authorization: Bearer <patient_token>
```

**Success Response (200 OK):**
```json
{
  "valid": true,
  "patientId": "60d5f8c9e5b3a72b8c8f8a1c",
  "healthId": "PAT-2026-001234"
}
```

---

### 2.7 Get Patient Profile

**Endpoint:** `GET /api/patient-auth/me`

**Access:** Private (Patient)

**Description:** Retrieves the authenticated patient's profile.

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1c",
  "healthId": "PAT-2026-001234",
  "name": "Jane Doe",
  "phone": "+1234567890",
  "email": "jane.doe@example.com",
  "registrationMode": "SELF",
  "claimed": true,
  "claimedAt": "2026-01-19T10:00:00.000Z",
  "isActive": true,
  "createdAt": "2026-01-15T10:00:00.000Z",
  "updatedAt": "2026-01-19T10:00:00.000Z"
}
```

---

## 3. User Management

### 3.1 Create User

**Endpoint:** `POST /api/users`

**Access:** Public (should be protected with authentication in production)

**Description:** Creates a new user (staff, doctor, admin).

**Request Body:**
```json
{
  "name": "Dr. John Smith",
  "email": "john.smith@hospital.com",
  "password": "securePassword123",
  "role": "DOCTOR",
  "orgId": "60d5f8c9e5b3a72b8c8f8a1c"
}
```

**Success Response (201 Created):**
```json
{
  "message": "User created successfully",
  "user": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "name": "Dr. John Smith",
    "email": "john.smith@hospital.com",
    "role": "DOCTOR",
    "orgId": "60d5f8c9e5b3a72b8c8f8a1c",
    "isActive": true,
    "createdAt": "2026-01-19T10:00:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Validation errors (missing fields, invalid email, weak password)
- `409 Conflict`: Email already exists

---

### 3.2 Get All Users

**Endpoint:** `GET /api/users`

**Access:** Public (should be protected)

**Description:** Retrieves all users with optional filters.

**Query Parameters:**
- `role` (string, optional): Filter by role (ADMIN, DOCTOR, SYS_ADMIN, PATIENT)
- `isActive` (boolean, optional): Filter by active status
- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 20)

**Success Response (200 OK):**
```json
{
  "count": 50,
  "page": 1,
  "limit": 20,
  "totalPages": 3,
  "users": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1c",
      "name": "Dr. John Smith",
      "email": "john.smith@hospital.com",
      "role": "DOCTOR",
      "isActive": true,
      "createdAt": "2026-01-19T10:00:00.000Z"
    }
  ]
}
```

---

### 3.3 Get User by ID

**Endpoint:** `GET /api/users/:id`

**Access:** Public (should be protected)

**Description:** Retrieves a specific user by ID.

**URL Parameters:**
- `id` (string, required): User ID

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1c",
  "name": "Dr. John Smith",
  "email": "john.smith@hospital.com",
  "role": "DOCTOR",
  "orgId": "60d5f8c9e5b3a72b8c8f8a1c",
  "isActive": true,
  "createdAt": "2026-01-19T10:00:00.000Z",
  "updatedAt": "2026-01-19T10:00:00.000Z"
}
```

**Error Response:**
- `404 Not Found`: User not found

---

### 3.4 Update User

**Endpoint:** `PUT /api/users/:id`

**Access:** Public (should be protected)

**Description:** Updates user information.

**Request Body:**
```json
{
  "name": "Dr. John Smith Jr.",
  "email": "john.smith.jr@hospital.com",
  "role": "ADMIN"
}
```

**Success Response (200 OK):**
```json
{
  "message": "User updated successfully",
  "user": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "name": "Dr. John Smith Jr.",
    "email": "john.smith.jr@hospital.com",
    "role": "ADMIN",
    "updatedAt": "2026-01-19T11:00:00.000Z"
  }
}
```

---

### 3.5 Delete User (Soft Delete)

**Endpoint:** `DELETE /api/users/:id`

**Access:** Public (should be protected)

**Description:** Soft deletes a user by setting isActive to false.

**Success Response (200 OK):**
```json
{
  "message": "User deactivated successfully"
}
```

---

### 3.6 Get Users by Role

**Endpoint:** `GET /api/users/role/:role`

**Access:** Public (should be protected)

**Description:** Retrieves all users with a specific role.

**URL Parameters:**
- `role` (string, required): ADMIN, DOCTOR, SYS_ADMIN, PATIENT

**Success Response (200 OK):**
```json
{
  "count": 15,
  "role": "DOCTOR",
  "users": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1c",
      "name": "Dr. John Smith",
      "email": "john.smith@hospital.com",
      "role": "DOCTOR",
      "isActive": true
    }
  ]
}
```

---

## 4. Patient Management

### 4.1 Create Patient (Admin)

**Endpoint:** `POST /api/patients`

**Access:** ADMIN only

**Description:** Creates a new patient record (ASSISTED or TEMPORARY mode).

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "name": "John Doe",
  "phone": "+1234567890",
  "email": "john.doe@example.com",
  "registrationMode": "ASSISTED"
}
```

**Success Response (201 Created):**
```json
{
  "message": "Patient created successfully",
  "patient": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "healthId": "PAT-2026-001235",
    "name": "John Doe",
    "phone": "+1234567890",
    "email": "john.doe@example.com",
    "registrationMode": "ASSISTED",
    "claimed": false,
    "createdBy": "60d5f8c9e5b3a72b8c8f8a1b",
    "createdAt": "2026-01-19T10:00:00.000Z"
  }
}
```

---

### 4.2 Get Patient Basic Info

**Endpoint:** `GET /api/patients/:healthId/basic`

**Access:** ADMIN, DOCTOR

**Description:** Retrieves basic patient information by healthId.

**URL Parameters:**
- `healthId` (string, required): Patient health ID

**Success Response (200 OK):**
```json
{
  "healthId": "PAT-2026-001234",
  "name": "Jane Doe",
  "phone": "+1234567890",
  "email": "jane.doe@example.com",
  "registrationMode": "SELF",
  "claimed": true,
  "isActive": true
}
```

---

### 4.3 Generate Patient AI Summary

**Endpoint:** `POST /api/patients/:id/ai-summary`

**Access:** DOCTOR (with consent)

**Description:** Generates an AI-powered summary of patient's medical documents.

**URL Parameters:**
- `id` (string, required): Patient ID

**Query Parameters:**
- `force` (boolean, optional): Regenerate even if recent summary exists

**Success Response (201 Created):**
```json
{
  "message": "AI summary generated successfully",
  "summary": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
    "generatedBy": "60d5f8c9e5b3a72b8c8f8a1a",
    "summaryText": "Patient has a history of hypertension...",
    "documentsAnalyzed": 5,
    "generatedAt": "2026-01-19T10:00:00.000Z"
  }
}
```

---

### 4.4 Get Patient AI Summary

**Endpoint:** `GET /api/patients/:id/ai-summary`

**Access:** DOCTOR (with consent)

**Description:** Retrieves the latest AI summary for a patient.

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1c",
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "generatedBy": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1a",
    "name": "Dr. John Smith",
    "email": "john.smith@hospital.com"
  },
  "summaryText": "Patient has a history of hypertension...",
  "documentsAnalyzed": 5,
  "generatedAt": "2026-01-19T10:00:00.000Z"
}
```

---

### 4.5 Get Patient AI Summary History

**Endpoint:** `GET /api/patients/:id/ai-summary/history`

**Access:** DOCTOR (with consent)

**Description:** Retrieves all AI summaries for a patient.

**Success Response (200 OK):**
```json
{
  "count": 3,
  "summaries": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1c",
      "generatedBy": "Dr. John Smith",
      "documentsAnalyzed": 5,
      "generatedAt": "2026-01-19T10:00:00.000Z"
    }
  ]
}
```

---

### 4.6 Delete Patient AI Summary

**Endpoint:** `DELETE /api/patients/:id/ai-summary/:summaryId`

**Access:** DOCTOR (with consent, must be creator)

**Description:** Deletes a specific AI summary.

**Success Response (200 OK):**
```json
{
  "message": "AI summary deleted successfully"
}
```

---

## 5. Consent Management

### 5.1 Create Consent

**Endpoint:** `POST /api/consents`

**Access:** Private - PATIENT only

**Description:** Patient grants consent to a doctor for accessing their medical records.

**Headers:**
```
Authorization: Bearer <patient_token>
```

**Request Body:**
```json
{
  "grantedToEmail": "doctor@hospital.com",
  "scopes": ["READ_MEDICAL", "READ_PRESCRIPTIONS"],
  "purpose": "Routine checkup and treatment",
  "durationDays": 30
}
```

**Scope Options:**
- `READ_BASIC`: Basic patient information
- `READ_MEDICAL`: Medical documents and history
- `READ_PRESCRIPTIONS`: Prescription records
- `READ_LAB_RESULTS`: Laboratory results
- `WRITE_MEDICAL`: Add medical records
- `WRITE_PRESCRIPTIONS`: Write prescriptions
- `FULL_ACCESS`: Complete access to all records

**Success Response (201 Created):**
```json
{
  "message": "Consent granted successfully",
  "consent": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "patient": "60d5f8c9e5b3a72b8c8f8a1b",
    "grantedTo": "60d5f8c9e5b3a72b8c8f8a1a",
    "scopes": ["READ_MEDICAL", "READ_PRESCRIPTIONS"],
    "purpose": "Routine checkup and treatment",
    "status": "ACTIVE",
    "expiresAt": "2026-02-18T10:00:00.000Z",
    "createdAt": "2026-01-19T10:00:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Invalid input or doctor not found
- `409 Conflict`: Active consent already exists

---

### 5.2 List Patient's Consents

**Endpoint:** `GET /api/consents/my-consents`

**Access:** Private - PATIENT only

**Description:** Patient views all consents they have granted.

**Query Parameters:**
- `status` (string, optional): ACTIVE, EXPIRED, REVOKED
- `page` (number, optional): Page number
- `limit` (number, optional): Items per page

**Success Response (200 OK):**
```json
{
  "count": 5,
  "page": 1,
  "limit": 20,
  "consents": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1c",
      "grantedTo": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1a",
        "name": "Dr. John Smith",
        "email": "doctor@hospital.com"
      },
      "scopes": ["READ_MEDICAL", "READ_PRESCRIPTIONS"],
      "purpose": "Routine checkup and treatment",
      "status": "ACTIVE",
      "expiresAt": "2026-02-18T10:00:00.000Z",
      "createdAt": "2026-01-19T10:00:00.000Z"
    }
  ]
}
```

---

### 5.3 Get Consent by ID

**Endpoint:** `GET /api/consents/:id`

**Access:** Private - PATIENT (owner) or DOCTOR (grantee)

**Description:** Retrieves a specific consent by ID.

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1c",
  "patient": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1b",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe"
  },
  "grantedTo": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1a",
    "name": "Dr. John Smith",
    "email": "doctor@hospital.com"
  },
  "scopes": ["READ_MEDICAL", "READ_PRESCRIPTIONS"],
  "purpose": "Routine checkup and treatment",
  "status": "ACTIVE",
  "expiresAt": "2026-02-18T10:00:00.000Z",
  "createdAt": "2026-01-19T10:00:00.000Z"
}
```

---

### 5.4 Revoke Consent

**Endpoint:** `POST /api/consents/:id/revoke`

**Access:** Private - PATIENT only (creator)

**Description:** Patient revokes previously granted consent.

**Request Body:**
```json
{
  "reason": "No longer receiving treatment from this doctor"
}
```

**Success Response (200 OK):**
```json
{
  "message": "Consent revoked successfully",
  "consent": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "status": "REVOKED",
    "revokedAt": "2026-01-19T11:00:00.000Z"
  }
}
```

---

### 5.5 List Consents Granted to Doctor

**Endpoint:** `GET /api/consents/granted-to-me`

**Access:** Private - DOCTOR, ADMIN, SYS_ADMIN

**Description:** Doctor views all consents granted to them by patients.

**Query Parameters:**
- `patientHealthId` (string, optional): Filter by patient
- `status` (string, optional): ACTIVE, EXPIRED, REVOKED
- `page` (number, optional): Page number
- `limit` (number, optional): Items per page

**Success Response (200 OK):**
```json
{
  "count": 10,
  "page": 1,
  "limit": 20,
  "consents": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1c",
      "patient": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1b",
        "healthId": "PAT-2026-001234",
        "name": "Jane Doe"
      },
      "scopes": ["READ_MEDICAL", "READ_PRESCRIPTIONS"],
      "purpose": "Routine checkup and treatment",
      "status": "ACTIVE",
      "expiresAt": "2026-02-18T10:00:00.000Z",
      "createdAt": "2026-01-19T10:00:00.000Z"
    }
  ]
}
```

---

## 6. Visit Management

### 6.1 Create Visit

**Endpoint:** `POST /api/visits`

**Access:** ADMIN only

**Description:** Creates a new patient visit record.

**Request Body:**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "doctorId": "60d5f8c9e5b3a72b8c8f8a1a",
  "hospitalId": "60d5f8c9e5b3a72b8c8f8a1c",
  "visitType": "STANDARD",
  "status": "ACTIVE"
}
```

**Visit Types:**
- `STANDARD`: Regular scheduled visit
- `TEMPORARY`: Walk-in or temporary visit
- `EMERGENCY`: Emergency visit

**Success Response (201 Created):**
```json
{
  "message": "Visit created successfully",
  "visit": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1d",
    "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
    "doctorId": "60d5f8c9e5b3a72b8c8f8a1a",
    "hospitalId": "60d5f8c9e5b3a72b8c8f8a1c",
    "visitType": "STANDARD",
    "status": "ACTIVE",
    "createdBy": "60d5f8c9e5b3a72b8c8f8a1e",
    "createdAt": "2026-01-19T10:00:00.000Z"
  }
}
```

---

### 6.2 Get All Visits

**Endpoint:** `GET /api/visits`

**Access:** ADMIN (all visits), DOCTOR (own visits only)

**Description:** Retrieves visits with filtering.

**Query Parameters:**
- `doctorId` (string, optional): Filter by doctor
- `startDate` (ISO date, optional): Filter from date
- `endDate` (ISO date, optional): Filter to date
- `status` (string, optional): ACTIVE, COMPLETED
- `visitType` (string, optional): STANDARD, TEMPORARY, EMERGENCY
- `page` (number, optional): Page number
- `limit` (number, optional): Items per page

**Success Response (200 OK):**
```json
{
  "count": 25,
  "page": 1,
  "limit": 20,
  "totalPages": 2,
  "visits": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1d",
      "patientId": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1b",
        "healthId": "PAT-2026-001234",
        "name": "Jane Doe"
      },
      "doctorId": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1a",
        "name": "Dr. John Smith"
      },
      "visitType": "STANDARD",
      "status": "ACTIVE",
      "createdAt": "2026-01-19T10:00:00.000Z"
    }
  ]
}
```

---

### 6.3 Get Visit by ID

**Endpoint:** `GET /api/visits/:visitId`

**Access:** ADMIN (always), DOCTOR (only own visits)

**Description:** Retrieves visit metadata by ID (no medical data).

**URL Parameters:**
- `visitId` (string, required): Visit ID

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1d",
  "patientId": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1b",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe"
  },
  "doctorId": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1a",
    "name": "Dr. John Smith",
    "email": "doctor@hospital.com"
  },
  "hospitalId": "60d5f8c9e5b3a72b8c8f8a1c",
  "visitType": "STANDARD",
  "status": "ACTIVE",
  "createdBy": "60d5f8c9e5b3a72b8c8f8a1e",
  "createdAt": "2026-01-19T10:00:00.000Z",
  "updatedAt": "2026-01-19T10:00:00.000Z"
}
```

---

## 7. Medical Document Management

### 7.1 Upload Document

**Endpoint:** `POST /api/documents/upload`

**Access:** ADMIN, DOCTOR, PATIENT (authenticated users)

**Description:** Uploads a medical document for a patient.

**Content-Type:** `multipart/form-data`

**Form Fields:**
- `file` (file, required): The document file
- `patientId` (string, required): Patient ID
- `visitId` (string, optional): Associated visit ID
- `type` (string, required): Document type

**Document Types:**
- `LAB_REPORT`
- `PRESCRIPTION`
- `IMAGING`
- `CONSENT_FORM`
- `MEDICAL_CERTIFICATE`
- `DISCHARGE_SUMMARY`
- `OTHER`

**Success Response (201 Created):**
```json
{
  "message": "Document uploaded successfully",
  "document": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1e",
    "patient": "60d5f8c9e5b3a72b8c8f8a1b",
    "visit": "60d5f8c9e5b3a72b8c8f8a1d",
    "uploadedBy": "60d5f8c9e5b3a72b8c8f8a1a",
    "uploaderRole": "User",
    "type": "LAB_REPORT",
    "source": "UPLOAD",
    "fileMeta": {
      "originalName": "blood_test_results.pdf",
      "mimeType": "application/pdf",
      "size": 245678,
      "extension": "pdf"
    },
    "storageKey": "documents/60d5f8c9e5b3a72b8c8f8a1b/2026-01-19/abc123.pdf",
    "locked": false,
    "createdAt": "2026-01-19T10:00:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Missing required fields or invalid file type
- `413 Payload Too Large`: File size exceeds limit

---

### 7.2 Get Document Metadata

**Endpoint:** `GET /api/documents/:documentId`

**Access:** ADMIN (always), DOCTOR (with consent), PATIENT (own documents)

**Description:** Retrieves document metadata by ID.

**Authorization:**
- ADMIN/SYS_ADMIN: Can access any document
- DOCTOR: Requires active consent with patient
- PATIENT: Can only access own documents

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1e",
  "patient": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1b",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe"
  },
  "visit": "60d5f8c9e5b3a72b8c8f8a1d",
  "uploadedBy": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1a",
    "name": "Dr. John Smith"
  },
  "uploaderRole": "User",
  "type": "LAB_REPORT",
  "source": "UPLOAD",
  "fileMeta": {
    "originalName": "blood_test_results.pdf",
    "mimeType": "application/pdf",
    "size": 245678,
    "extension": "pdf"
  },
  "locked": false,
  "textExtracted": true,
  "createdAt": "2026-01-19T10:00:00.000Z"
}
```

**Error Responses:**
- `404 Not Found`: Document not found
- `403 Forbidden`: No consent or not authorized

---

### 7.3 Download Document

**Endpoint:** `GET /api/documents/:documentId/download`

**Access:** ADMIN (always), DOCTOR (with consent), PATIENT (own documents)

**Description:** Downloads the document file securely.

**Success Response (200 OK):**
- Content-Type: Based on document MIME type
- Content-Disposition: attachment; filename="blood_test_results.pdf"
- Body: Binary file data

**Error Responses:**
- `404 Not Found`: Document or file not found
- `403 Forbidden`: No consent or not authorized

---

## 8. Timeline & Overview

### 8.1 Get Patient Timeline

**Endpoint:** `GET /api/timeline/patient/:patientId`

**Access:** ADMIN, DOCTOR (if assigned), PATIENT (own timeline)

**Description:** Retrieves merged timeline of visits and documents for a patient.

**Query Parameters:**
- `startDate` (ISO date, optional): Filter from date
- `endDate` (ISO date, optional): Filter to date
- `types` (string, optional): Comma-separated (VISIT,DOCUMENT)
- `limit` (number, optional): Items per page
- `offset` (number, optional): Offset for pagination
- `populateRefs` (boolean, optional): Populate references

**Success Response (200 OK):**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "count": 15,
  "timeline": [
    {
      "type": "VISIT",
      "date": "2026-01-19T10:00:00.000Z",
      "data": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1d",
        "doctorId": {
          "name": "Dr. John Smith"
        },
        "visitType": "STANDARD",
        "status": "ACTIVE"
      }
    },
    {
      "type": "DOCUMENT",
      "date": "2026-01-19T11:00:00.000Z",
      "data": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1e",
        "type": "LAB_REPORT",
        "fileMeta": {
          "originalName": "blood_test_results.pdf"
        }
      }
    }
  ]
}
```

---

### 8.2 Get Timeline Statistics

**Endpoint:** `GET /api/timeline/patient/:patientId/stats`

**Access:** ADMIN, DOCTOR (if assigned), PATIENT (own timeline)

**Description:** Retrieves timeline statistics for a patient.

**Query Parameters:**
- `startDate` (ISO date, optional): Filter from date
- `endDate` (ISO date, optional): Filter to date

**Success Response (200 OK):**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "totalVisits": 25,
  "totalDocuments": 48,
  "visitsByType": {
    "STANDARD": 20,
    "EMERGENCY": 3,
    "TEMPORARY": 2
  },
  "documentsByType": {
    "LAB_REPORT": 15,
    "PRESCRIPTION": 20,
    "IMAGING": 10,
    "OTHER": 3
  },
  "recentActivity": "2026-01-19T11:00:00.000Z"
}
```

---

### 8.3 Search Timeline

**Endpoint:** `GET /api/timeline/patient/:patientId/search`

**Access:** ADMIN, DOCTOR (if assigned), PATIENT (own timeline)

**Description:** Searches timeline with advanced filters.

**Query Parameters:**
- `documentType` (string, optional): Filter by document type
- `visitType` (string, optional): Filter by visit type
- `status` (string, optional): Filter by status
- `locked` (boolean, optional): Filter by locked status
- `source` (string, optional): Filter by source
- `startDate` (ISO date, optional): Filter from date
- `endDate` (ISO date, optional): Filter to date
- `limit` (number, optional): Items per page
- `offset` (number, optional): Offset for pagination

**Success Response (200 OK):**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "filters": {
    "documentType": "LAB_REPORT",
    "startDate": "2026-01-01T00:00:00.000Z"
  },
  "count": 5,
  "results": [
    {
      "type": "DOCUMENT",
      "date": "2026-01-19T11:00:00.000Z",
      "data": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1e",
        "type": "LAB_REPORT",
        "fileMeta": {
          "originalName": "blood_test_results.pdf"
        }
      }
    }
  ]
}
```

---

### 8.4 Get Visit Timeline

**Endpoint:** `GET /api/timeline/visit/:visitId`

**Access:** ADMIN, DOCTOR (if assigned to visit)

**Description:** Retrieves visit details with associated documents.

**Query Parameters:**
- `populateRefs` (boolean, optional): Populate references

**Success Response (200 OK):**
```json
{
  "visitId": "60d5f8c9e5b3a72b8c8f8a1d",
  "visit": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1d",
    "patientId": {
      "name": "Jane Doe",
      "healthId": "PAT-2026-001234"
    },
    "doctorId": {
      "name": "Dr. John Smith"
    },
    "visitType": "STANDARD",
    "status": "ACTIVE",
    "createdAt": "2026-01-19T10:00:00.000Z"
  },
  "documents": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1e",
      "type": "LAB_REPORT",
      "fileMeta": {
        "originalName": "blood_test_results.pdf"
      },
      "createdAt": "2026-01-19T11:00:00.000Z"
    }
  ]
}
```

---

## 9. Doctor-Specific Operations

### 9.1 Get Patient Overview (Doctor)

**Endpoint:** `GET /api/doctor/patient/:patientId/overview`

**Access:** DOCTOR only (with valid consent)

**Description:** Retrieves comprehensive patient overview for doctors.

**Success Response (200 OK):**
```json
{
  "patient": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1b",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe",
    "phone": "+1234567890",
    "email": "jane.doe@example.com"
  },
  "consent": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "scopes": ["READ_MEDICAL", "READ_PRESCRIPTIONS"],
    "expiresAt": "2026-02-18T10:00:00.000Z"
  },
  "summary": {
    "totalVisits": 5,
    "totalDocuments": 12,
    "lastVisit": "2026-01-15T10:00:00.000Z",
    "lastDocument": "2026-01-19T11:00:00.000Z"
  }
}
```

**Error Responses:**
- `403 Forbidden`: No active consent
- `404 Not Found`: Patient not found

---

### 9.2 Get Patient Timeline (Doctor)

**Endpoint:** `GET /api/doctor/patient/:patientId/timeline`

**Access:** DOCTOR only (with valid consent)

**Description:** Retrieves patient timeline for doctors with consent check.

**Query Parameters:**
- `startDate` (ISO date, optional): Filter from date
- `endDate` (ISO date, optional): Filter to date
- `types` (string, optional): Comma-separated (VISIT,DOCUMENT)
- `limit` (number, optional): Items per page
- `offset` (number, optional): Offset for pagination
- `populateRefs` (boolean, optional): Populate references

**Success Response (200 OK):**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "consent": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1c",
    "scopes": ["READ_MEDICAL", "READ_PRESCRIPTIONS"],
    "expiresAt": "2026-02-18T10:00:00.000Z"
  },
  "count": 15,
  "timeline": [
    {
      "type": "VISIT",
      "date": "2026-01-19T10:00:00.000Z",
      "data": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1d",
        "visitType": "STANDARD",
        "status": "ACTIVE"
      }
    }
  ]
}
```

---

### 9.3 Get Patient's Own Timeline

**Endpoint:** `GET /api/patient/me/timeline`

**Access:** PATIENT only (own data)

**Description:** Allows patients to view their own timeline without consent requirements.

**Query Parameters:**
- `startDate` (ISO date, optional): Filter from date
- `endDate` (ISO date, optional): Filter to date
- `types` (string, optional): Comma-separated (VISIT,DOCUMENT)
- `limit` (number, optional): Items per page
- `offset` (number, optional): Offset for pagination
- `populateRefs` (boolean, optional): Populate references

**Success Response (200 OK):**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "count": 15,
  "timeline": [
    {
      "type": "VISIT",
      "date": "2026-01-19T10:00:00.000Z",
      "data": {
        "_id": "60d5f8c9e5b3a72b8c8f8a1d",
        "doctorId": {
          "name": "Dr. John Smith"
        },
        "visitType": "STANDARD",
        "status": "ACTIVE"
      }
    }
  ]
}
```

---

## 10. AI-Powered Features

### 10.1 Check AI Service Status

**Endpoint:** `GET /api/ai/status`

**Access:** Public

**Description:** Checks if Gemini AI service is configured and available.

**Success Response (200 OK):**
```json
{
  "status": "available",
  "configured": true,
  "model": "gemini-3-flash-preview"
}
```

**Unavailable Response (503 Service Unavailable):**
```json
{
  "status": "unavailable",
  "configured": false,
  "message": "Gemini AI is not configured"
}
```

---

### 10.2 Generate AI Text

**Endpoint:** `POST /api/ai/generate`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** General-purpose AI text generation.

**Request Body:**
```json
{
  "prompt": "Summarize the key findings from this lab report...",
  "options": {
    "temperature": 0.7,
    "maxOutputTokens": 1024
  }
}
```

**Success Response (200 OK):**
```json
{
  "text": "The lab report shows the following key findings...",
  "tokensUsed": 245
}
```

---

### 10.3 Generate Medical Summary

**Endpoint:** `POST /api/ai/medical-summary`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** Generates AI-powered medical summary from provided data.

**Request Body:**
```json
{
  "medicalData": "Patient history: Hypertension, diabetes...",
  "context": "Pre-surgery assessment"
}
```

**Success Response (200 OK):**
```json
{
  "summary": "Patient presents with controlled hypertension and type 2 diabetes...",
  "keyPoints": [
    "Hypertension - controlled with medication",
    "Type 2 diabetes - stable",
    "No known drug allergies"
  ]
}
```

---

### 10.4 Generate Patient Education Content

**Endpoint:** `POST /api/ai/patient-education`

**Access:** All authenticated users

**Description:** Generates patient-friendly educational content about medical topics.

**Request Body:**
```json
{
  "topic": "Managing diabetes through diet",
  "complexity": "simple"
}
```

**Success Response (200 OK):**
```json
{
  "content": "Managing diabetes through diet is important...",
  "tips": [
    "Monitor carbohydrate intake",
    "Choose whole grains",
    "Eat regular meals"
  ]
}
```

---

### 10.5 Analyze Symptoms

**Endpoint:** `POST /api/ai/analyze-symptoms`

**Access:** All authenticated users

**Description:** Provides AI-powered symptom analysis (not medical advice).

**Request Body:**
```json
{
  "symptoms": ["fever", "headache", "fatigue"],
  "duration": "3 days",
  "severity": "moderate"
}
```

**Success Response (200 OK):**
```json
{
  "analysis": "Based on the symptoms provided...",
  "possibleCauses": [
    "Viral infection (common cold/flu)",
    "Dehydration",
    "Stress"
  ],
  "recommendations": [
    "Rest and hydration",
    "Monitor temperature",
    "Consult doctor if symptoms persist"
  ],
  "disclaimer": "This is not medical advice. Please consult a healthcare professional."
}
```

---

### 10.6 Get Medicine Information

**Endpoint:** `POST /api/ai/medicine-info`

**Access:** All authenticated users

**Description:** Retrieves AI-generated information about medications.

**Request Body:**
```json
{
  "medicineName": "Metformin",
  "includeInteractions": true
}
```

**Success Response (200 OK):**
```json
{
  "name": "Metformin",
  "description": "Metformin is used to treat type 2 diabetes...",
  "commonUses": ["Type 2 diabetes management"],
  "sideEffects": ["Nausea", "Diarrhea", "Stomach upset"],
  "interactions": ["Alcohol", "Certain antibiotics"],
  "disclaimer": "Consult your healthcare provider for personalized information."
}
```

---

### 10.7 Generate Patient Summary

**Endpoint:** `POST /api/ai/patient-summary`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** Generates comprehensive AI summary of patient's medical documents.

**Request Body:**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "includeDocumentTypes": ["LAB_REPORT", "PRESCRIPTION", "IMAGING"],
  "dateRange": {
    "startDate": "2025-01-01T00:00:00.000Z",
    "endDate": "2026-01-19T23:59:59.000Z"
  }
}
```

**Success Response (201 Created):**
```json
{
  "message": "Patient summary generated successfully",
  "summary": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1f",
    "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
    "generatedBy": "60d5f8c9e5b3a72b8c8f8a1a",
    "summaryText": "Comprehensive patient summary...",
    "documentsAnalyzed": 12,
    "documentTypes": ["LAB_REPORT", "PRESCRIPTION", "IMAGING"],
    "dateRange": {
      "startDate": "2025-01-01T00:00:00.000Z",
      "endDate": "2026-01-19T23:59:59.000Z"
    },
    "generatedAt": "2026-01-19T12:00:00.000Z"
  }
}
```

---

### 10.8 Get Patient Summaries

**Endpoint:** `GET /api/ai/patient-summary/:patientId`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** Retrieves all AI summaries for a patient.

**Success Response (200 OK):**
```json
{
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "count": 5,
  "summaries": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1f",
      "generatedBy": {
        "name": "Dr. John Smith"
      },
      "documentsAnalyzed": 12,
      "generatedAt": "2026-01-19T12:00:00.000Z"
    }
  ]
}
```

---

### 10.9 Get Latest Patient Summary

**Endpoint:** `GET /api/ai/patient-summary/:patientId/latest`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** Retrieves the most recent AI summary for a patient.

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1f",
  "patientId": "60d5f8c9e5b3a72b8c8f8a1b",
  "generatedBy": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1a",
    "name": "Dr. John Smith"
  },
  "summaryText": "Comprehensive patient summary...",
  "documentsAnalyzed": 12,
  "generatedAt": "2026-01-19T12:00:00.000Z"
}
```

---

### 10.10 Get Summary by ID

**Endpoint:** `GET /api/ai/summary/:summaryId`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** Retrieves a specific AI summary by ID.

**Success Response (200 OK):**
```json
{
  "_id": "60d5f8c9e5b3a72b8c8f8a1f",
  "patientId": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1b",
    "healthId": "PAT-2026-001234",
    "name": "Jane Doe"
  },
  "generatedBy": {
    "_id": "60d5f8c9e5b3a72b8c8f8a1a",
    "name": "Dr. John Smith"
  },
  "summaryText": "Comprehensive patient summary...",
  "documentsAnalyzed": 12,
  "generatedAt": "2026-01-19T12:00:00.000Z"
}
```

---

### 10.11 Delete Summary

**Endpoint:** `DELETE /api/ai/summary/:summaryId`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** Deletes an AI summary (must be creator or admin).

**Success Response (200 OK):**
```json
{
  "message": "Summary deleted successfully"
}
```

---

### 10.12 Get Doctor's Summaries

**Endpoint:** `GET /api/ai/my-summaries`

**Access:** DOCTOR, ADMIN, SYS_ADMIN

**Description:** Retrieves all summaries created by the authenticated doctor.

**Query Parameters:**
- `page` (number, optional): Page number
- `limit` (number, optional): Items per page

**Success Response (200 OK):**
```json
{
  "count": 25,
  "page": 1,
  "limit": 20,
  "summaries": [
    {
      "_id": "60d5f8c9e5b3a72b8c8f8a1f",
      "patientId": {
        "healthId": "PAT-2026-001234",
        "name": "Jane Doe"
      },
      "documentsAnalyzed": 12,
      "generatedAt": "2026-01-19T12:00:00.000Z"
    }
  ]
}
```

---

## 11. Common Data Models

### 11.1 User Model

```typescript
{
  _id: ObjectId,
  name: string,
  email: string,
  passwordHash: string (excluded by default),
  role: "ADMIN" | "DOCTOR" | "SYS_ADMIN" | "PATIENT",
  patientProfile: ObjectId | null,  // Reference to Patient (PATIENT role only)
  orgId: ObjectId | null,           // Reference to Organization
  isActive: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### 11.2 Patient Model

```typescript
{
  _id: ObjectId,
  healthId: string,                 // Unique patient identifier
  name: string,
  phone: string,
  email: string | null,
  passwordHash: string (excluded by default),
  pinHash: string (excluded by default),
  createdBy: ObjectId | null,       // Reference to User (ADMIN who created)
  registrationMode: "SELF" | "ASSISTED" | "TEMPORARY",
  claimed: boolean,
  claimedAt: Date | null,
  claimedBy: ObjectId | null,       // Self-reference to Patient
  isActive: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### 11.3 Visit Model

```typescript
{
  _id: ObjectId,
  patientId: ObjectId,              // Reference to Patient
  doctorId: ObjectId,               // Reference to User (DOCTOR)
  hospitalId: ObjectId | null,      // Reference to Hospital
  visitType: "STANDARD" | "TEMPORARY" | "EMERGENCY",
  status: "ACTIVE" | "COMPLETED",
  createdBy: ObjectId,              // Reference to User
  createdAt: Date,
  updatedAt: Date
}
```

### 11.4 ConsentSession Model

```typescript
{
  _id: ObjectId,
  patient: ObjectId,                // Reference to Patient
  grantedTo: ObjectId,              // Reference to User (DOCTOR)
  scopes: string[],                 // Array of permission scopes
  purpose: string,
  status: "ACTIVE" | "EXPIRED" | "REVOKED",
  expiresAt: Date,
  revokedAt: Date | null,
  createdByIp: string,
  createdByDevice: string,
  createdAt: Date,
  updatedAt: Date
}
```

**Available Scopes:**
- `READ_BASIC`: Basic patient information
- `READ_MEDICAL`: Medical documents and history
- `READ_PRESCRIPTIONS`: Prescription records
- `READ_LAB_RESULTS`: Laboratory results
- `WRITE_MEDICAL`: Add medical records
- `WRITE_PRESCRIPTIONS`: Write prescriptions
- `FULL_ACCESS`: Complete access to all records

### 11.5 MedicalDocument Model

```typescript
{
  _id: ObjectId,
  patient: ObjectId,                // Reference to Patient
  visit: ObjectId | null,           // Reference to Visit
  uploadedBy: ObjectId,             // Reference to User or Patient
  uploaderRole: "User" | "Patient",
  type: "LAB_REPORT" | "PRESCRIPTION" | "IMAGING" | "CONSENT_FORM" | 
        "MEDICAL_CERTIFICATE" | "DISCHARGE_SUMMARY" | "OTHER",
  source: "UPLOAD" | "SCAN" | "GENERATED" | "IMPORTED",
  fileMeta: {
    originalName: string,
    mimeType: string,
    size: number,                   // Bytes
    encoding: string,
    extension: string
  },
  storageKey: string,               // Unique file storage path
  extractedText: string | null,     // OCR/PDF extracted text
  textExtracted: boolean,
  locked: boolean,                  // Immutable flag
  createdAt: Date,
  updatedAt: Date
}
```

### 11.6 Session Model

```typescript
{
  _id: ObjectId,
  userId: ObjectId,                 // Reference to User
  jwtId: string,                    // Unique JWT identifier
  token: string,
  expiresAt: Date,
  ipAddress: string,
  userAgent: string,
  deviceInfo: {
    browser: string,
    os: string,
    device: string
  },
  status: "ACTIVE" | "REVOKED" | "EXPIRED",
  revokedAt: Date | null,
  createdAt: Date,
  updatedAt: Date
}
```

### 11.7 AISummary Model

```typescript
{
  _id: ObjectId,
  patientId: ObjectId,              // Reference to Patient
  generatedBy: ObjectId,            // Reference to User (DOCTOR)
  summaryText: string,              // AI-generated summary
  documentsAnalyzed: number,
  documentTypes: string[],          // Types of documents included
  dateRange: {
    startDate: Date,
    endDate: Date
  },
  generatedAt: Date,
  createdAt: Date,
  updatedAt: Date
}
```

---

## 12. Error Handling

### Standard Error Response Format

All error responses follow this structure:

```json
{
  "message": "Human-readable error message",
  "code": "ERROR_CODE",              // Optional
  "details": {                       // Optional
    "field": "fieldName",
    "reason": "Specific error reason"
  }
}
```

### Common HTTP Status Codes

| Status Code | Meaning | Usage |
|------------|---------|-------|
| 200 | OK | Successful GET, PUT, PATCH, DELETE requests |
| 201 | Created | Successful POST request that creates a resource |
| 400 | Bad Request | Invalid input, validation errors |
| 401 | Unauthorized | Missing or invalid authentication token |
| 403 | Forbidden | User lacks permission to access resource |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Resource conflict (e.g., duplicate email) |
| 413 | Payload Too Large | File upload exceeds size limit |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server-side error |
| 503 | Service Unavailable | Service temporarily unavailable |

### Authentication Errors

**Missing Token:**
```json
{
  "message": "No token provided"
}
```

**Invalid Token:**
```json
{
  "valid": false,
  "message": "Token expired or invalid"
}
```

**Insufficient Permissions:**
```json
{
  "message": "Unauthorized",
  "code": "INSUFFICIENT_PERMISSIONS"
}
```

### Validation Errors

**Missing Required Fields:**
```json
{
  "message": "Email and password are required",
  "code": "VALIDATION_ERROR"
}
```

**Invalid Format:**
```json
{
  "message": "Please provide a valid email address",
  "code": "INVALID_FORMAT",
  "details": {
    "field": "email"
  }
}
```

### Consent Errors

**No Active Consent:**
```json
{
  "message": "No active consent found for this patient",
  "code": "NO_CONSENT"
}
```

**Consent Expired:**
```json
{
  "message": "Consent has expired",
  "code": "CONSENT_EXPIRED"
}
```

### AI Service Errors

**Service Unavailable:**
```json
{
  "message": "Gemini AI is not configured",
  "code": "AI_SERVICE_UNAVAILABLE"
}
```

**Rate Limit Exceeded:**
```json
{
  "message": "Rate limit exceeded. Please try again later.",
  "code": "RATE_LIMIT_EXCEEDED"
}
```

---

## Authentication Header Format

All protected endpoints require a JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token_here>
```

**Example:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2MGQ1ZjhjOWU1YjNhNzJiOGM4ZjhhMWMiLCJlbWFpbCI6ImRvY3RvckBleGFtcGxlLmNvbSIsInJvbGUiOiJET0NUT1IiLCJpYXQiOjE3MzY1MTAyMDAsImV4cCI6MTczNjU5NjYwMH0.xyz123abc456
```

---

## Notes

1. **Immutable Medical Records**: Medical documents follow WRITE-ONCE, READ-ONLY principles. Update and delete operations are not implemented to ensure medical record integrity.

2. **Consent Management**: All doctor access to patient medical data requires active consent, except for ADMIN users who have unrestricted access.

3. **Patient Registration Modes**:
   - **SELF**: Patient self-registers with phone verification
   - **ASSISTED**: Admin creates patient, patient claims via phone verification
   - **TEMPORARY**: Admin creates for walk-in patients, can be claimed later

4. **Token Expiration**: JWT tokens expire after 24 hours by default. Use the refresh endpoint to obtain a new token.

5. **File Upload Limits**: Document uploads are subject to size limits configured on the server.

6. **AI Features**: All AI features require Gemini API to be properly configured. Check `/api/ai/status` before using AI endpoints.

7. **Pagination**: Most list endpoints support pagination with `page` and `limit` query parameters. Default limit is typically 20 items per page.

8. **Date Formats**: All dates use ISO 8601 format (e.g., `2026-01-19T10:00:00.000Z`).

---

## Health Check Endpoint

**Endpoint:** `GET /api/health`

**Access:** Public

**Description:** Simple health check endpoint to verify API is running.

**Success Response (200 OK):**
```json
{
  "status": "OK",
  "timestamp": "2026-01-19T12:00:00.000Z"
}
```

---

**End of API Contract**
