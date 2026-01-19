/**
 * Test script for patient self-registration flow
 * 
 * This script demonstrates:
 * 1. Initiating patient registration (sending OTP)
 * 2. Completing patient registration (verifying OTP and setting password)
 * 3. Logging in with the newly created account
 * 
 * Usage:
 * - Ensure the backend server is running
 * - Run: node test-self-registration.js
 */

const API_BASE_URL = 'http://localhost:5000/api';

// Test data
const testPatient = {
  name: 'Test Patient Self Registration',
  phone: `+1${Math.floor(Math.random() * 9000000000 + 1000000000)}`, // Random phone
  email: `test${Date.now()}@example.com`, // Unique email
  password: 'TestPassword123'
};

console.log('🧪 Testing Patient Self-Registration Flow\n');
console.log('Test Patient Data:');
console.log(JSON.stringify(testPatient, null, 2));
console.log('\n' + '='.repeat(60) + '\n');

// Helper function to make API calls
async function apiCall(endpoint, method, body = null) {
  try {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
    const data = await response.json();

    return {
      status: response.status,
      ok: response.ok,
      data,
    };
  } catch (error) {
    console.error('❌ API call failed:', error.message);
    throw error;
  }
}

// Step 1: Initiate registration
async function step1_InitiateRegistration() {
  console.log('📝 Step 1: Initiating registration...');
  
  const result = await apiCall('/patient-auth/register', 'POST', {
    name: testPatient.name,
    phone: testPatient.phone,
    email: testPatient.email,
  });

  if (result.ok) {
    console.log('✅ Registration initiated successfully!');
    console.log('   - OTP sent to:', result.data.patient.phone);
    console.log('   - Temp Health ID:', result.data.tempHealthId);
    console.log('   - OTP (dev mode):', result.data.otp);
    console.log('   - Expires in:', result.data.expiresIn);
    return result.data;
  } else {
    console.error('❌ Registration initiation failed:', result.data.message);
    throw new Error(result.data.message);
  }
}

// Step 2: Complete registration
async function step2_CompleteRegistration(tempHealthId, otp) {
  console.log('\n📝 Step 2: Completing registration...');
  
  const result = await apiCall('/patient-auth/register/verify', 'POST', {
    tempHealthId,
    otp,
    password: testPatient.password,
  });

  if (result.ok) {
    console.log('✅ Registration completed successfully!');
    console.log('   - Health ID:', result.data.patient.healthId);
    console.log('   - Name:', result.data.patient.name);
    console.log('   - Registration Mode:', result.data.patient.registrationMode);
    console.log('   - Claimed:', result.data.patient.claimed);
    console.log('   - Token received:', result.data.token.substring(0, 20) + '...');
    return result.data;
  } else {
    console.error('❌ Registration completion failed:', result.data.message);
    throw new Error(result.data.message);
  }
}

// Step 3: Login with newly created account
async function step3_Login(healthId) {
  console.log('\n📝 Step 3: Logging in with new account...');
  
  const result = await apiCall('/patient-auth/login', 'POST', {
    healthId,
    password: testPatient.password,
  });

  if (result.ok) {
    console.log('✅ Login successful!');
    console.log('   - Health ID:', result.data.patient.healthId);
    console.log('   - Name:', result.data.patient.name);
    console.log('   - Token received:', result.data.token.substring(0, 20) + '...');
    return result.data;
  } else {
    console.error('❌ Login failed:', result.data.message);
    throw new Error(result.data.message);
  }
}

// Step 4: Verify token
async function step4_VerifyToken(token) {
  console.log('\n📝 Step 4: Verifying authentication token...');
  
  try {
    const response = await fetch(`${API_BASE_URL}/patient-auth/verify`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (response.ok) {
      console.log('✅ Token is valid!');
      console.log('   - Patient ID:', data.patient.id);
      console.log('   - Health ID:', data.patient.healthId);
      return data;
    } else {
      console.error('❌ Token verification failed:', data.message);
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('❌ Token verification error:', error.message);
    throw error;
  }
}

// Main test flow
async function runTests() {
  try {
    // Step 1: Initiate registration
    const initResult = await step1_InitiateRegistration();
    
    // Step 2: Complete registration
    const completeResult = await step2_CompleteRegistration(
      initResult.tempHealthId,
      initResult.otp
    );
    
    // Step 3: Login
    const loginResult = await step3_Login(completeResult.patient.healthId);
    
    // Step 4: Verify token
    await step4_VerifyToken(completeResult.token);
    
    console.log('\n' + '='.repeat(60));
    console.log('🎉 All tests passed successfully!');
    console.log('='.repeat(60));
    console.log('\n📋 Summary:');
    console.log(`   - Health ID: ${completeResult.patient.healthId}`);
    console.log(`   - Name: ${completeResult.patient.name}`);
    console.log(`   - Phone: ${completeResult.patient.phone}`);
    console.log(`   - Email: ${completeResult.patient.email}`);
    console.log(`   - Registration Mode: ${completeResult.patient.registrationMode}`);
    console.log(`   - Claimed: ${completeResult.patient.claimed}`);
    console.log(`   - Created At: ${completeResult.patient.createdAt}`);
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Additional test: Try duplicate phone registration
async function testDuplicatePhone(existingPhone) {
  console.log('\n' + '='.repeat(60));
  console.log('🧪 Testing duplicate phone number handling...\n');
  
  try {
    const result = await apiCall('/patient-auth/register', 'POST', {
      name: 'Duplicate Test',
      phone: existingPhone,
      email: `duplicate${Date.now()}@example.com`,
    });

    if (!result.ok && result.data.code === 'PHONE_ALREADY_EXISTS') {
      console.log('✅ Duplicate phone correctly rejected!');
      console.log('   - Error code:', result.data.code);
      console.log('   - Message:', result.data.message);
    } else {
      console.error('❌ Duplicate phone should have been rejected!');
    }
  } catch (error) {
    console.error('❌ Duplicate test error:', error.message);
  }
}

// Run all tests
(async () => {
  console.log('⚠️  Make sure the backend server is running on port 5000\n');
  
  await runTests();
  
  // Test duplicate phone after successful registration
  console.log('\n' + '='.repeat(60));
  await testDuplicatePhone(testPatient.phone);
  
  console.log('\n✨ All tests completed!\n');
})();
