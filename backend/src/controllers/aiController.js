/**
 * AI Controller
 * 
 * Handles AI-powered features using Gemini API
 */

import { generateText, isGeminiConfigured } from '../config/gemini.js';
import * as aiSummaryService from '../services/aiSummaryService.js';

/**
 * Check AI service status
 * GET /api/ai/status
 */
export const getAIStatus = async (req, res) => {
  try {
    const isConfigured = isGeminiConfigured();
    
    res.json({
      success: true,
      configured: isConfigured,
      message: isConfigured 
        ? 'AI service is ready' 
        : 'AI service is not configured. Please set GEMINI_API_KEY.',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error checking AI status',
      error: error.message,
    });
  }
};

/**
 * Generate AI text response
 * POST /api/ai/generate
 * 
 * Body:
 * {
 *   "prompt": "Your prompt here",
 *   "temperature": 0.7,  // optional
 *   "maxOutputTokens": 1024  // optional
 * }
 */
export const generateAIText = async (req, res) => {
  try {
    const { prompt, temperature, maxOutputTokens } = req.body;

    // Validate prompt
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Prompt is required and must be a non-empty string',
      });
    }

    // Check if AI is configured
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'AI service is not configured',
      });
    }

    // Generate text
    const options = {};
    if (temperature !== undefined) options.temperature = temperature;
    if (maxOutputTokens !== undefined) options.maxOutputTokens = maxOutputTokens;

    const response = await generateText(prompt, options);

    res.json({
      success: true,
      data: {
        prompt,
        response,
        options,
      },
    });
  } catch (error) {
    console.error('AI Generation Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error generating AI response',
      error: error.message,
    });
  }
};

/**
 * Generate medical summary
 * POST /api/ai/medical-summary
 * 
 * Body:
 * {
 *   "content": "Medical notes or document text",
 *   "summaryType": "brief" | "detailed"  // optional, default: "brief"
 * }
 */
export const generateMedicalSummary = async (req, res) => {
  try {
    const { content, summaryType = 'brief' } = req.body;

    // Validate content
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Content is required and must be a non-empty string',
      });
    }

    // Check if AI is configured
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'AI service is not configured',
      });
    }

    // Create prompt based on summary type
    let prompt;
    if (summaryType === 'detailed') {
      prompt = `Provide a detailed medical summary of the following content. Include key findings, observations, and relevant details:\n\n${content}`;
    } else {
      prompt = `Provide a brief, concise medical summary of the following content in 2-3 sentences:\n\n${content}`;
    }

    // Generate summary with lower temperature for consistency
    const summary = await generateText(prompt, {
      temperature: 0.3,
      maxOutputTokens: summaryType === 'detailed' ? 1024 : 512,
    });

    res.json({
      success: true,
      data: {
        originalLength: content.length,
        summaryType,
        summary,
      },
    });
  } catch (error) {
    console.error('Medical Summary Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error generating medical summary',
      error: error.message,
    });
  }
};

/**
 * Generate patient education content
 * POST /api/ai/patient-education
 * 
 * Body:
 * {
 *   "topic": "Medical topic or condition",
 *   "language": "simple" | "technical"  // optional, default: "simple"
 * }
 */
export const generatePatientEducation = async (req, res) => {
  try {
    const { topic, language = 'simple' } = req.body;

    // Validate topic
    if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Topic is required and must be a non-empty string',
      });
    }

    // Check if AI is configured
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'AI service is not configured',
      });
    }

    // Create prompt based on language level
    let prompt;
    if (language === 'technical') {
      prompt = `Explain ${topic} in medical terms with technical details. Include causes, symptoms, diagnosis, and treatment options.`;
    } else {
      prompt = `Explain ${topic} in simple, easy-to-understand language for a patient. Avoid medical jargon and use everyday terms. Include what it is, common symptoms, and general treatment approaches.`;
    }

    // Add disclaimer
    prompt += '\n\nNote: Include a disclaimer that this is educational information and not medical advice.';

    // Generate education content
    const content = await generateText(prompt, {
      temperature: 0.5,
      maxOutputTokens: 1024,
    });

    res.json({
      success: true,
      data: {
        topic,
        language,
        content,
      },
    });
  } catch (error) {
    console.error('Patient Education Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error generating patient education content',
      error: error.message,
    });
  }
};

/**
 * Analyze symptoms (for informational purposes only)
 * POST /api/ai/analyze-symptoms
 * 
 * Body:
 * {
 *   "symptoms": ["symptom1", "symptom2", ...],
 *   "duration": "optional duration string"
 * }
 */
export const analyzeSymptoms = async (req, res) => {
  try {
    const { symptoms, duration } = req.body;

    // Validate symptoms
    if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Symptoms must be a non-empty array',
      });
    }

    // Check if AI is configured
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'AI service is not configured',
      });
    }

    // Create prompt
    let prompt = `Provide general information about conditions commonly associated with the following symptoms: ${symptoms.join(', ')}.`;
    
    if (duration) {
      prompt += ` Duration: ${duration}.`;
    }

    prompt += '\n\nIMPORTANT: Include a clear disclaimer that this is for informational purposes only and is not a medical diagnosis. Advise consulting a healthcare professional for proper evaluation.';

    // Generate analysis
    const analysis = await generateText(prompt, {
      temperature: 0.4,
      maxOutputTokens: 800,
    });

    res.json({
      success: true,
      data: {
        symptoms,
        duration,
        analysis,
      },
      disclaimer: 'This information is for educational purposes only and is not a substitute for professional medical advice, diagnosis, or treatment.',
    });
  } catch (error) {
    console.error('Symptom Analysis Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error analyzing symptoms',
      error: error.message,
    });
  }
};

/**
 * Generate patient document summary
 * POST /api/ai/patient-summary
 * 
 * Body:
 * {
 *   "patientId": "patient_id",
 *   "documentIds": ["doc_id_1", "doc_id_2"]  // optional
 * }
 */
export const generatePatientSummary = async (req, res) => {
  try {
    const { patientId, documentIds } = req.body;
    const doctorId = req.user.userId;

    // Validate patientId
    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID is required',
      });
    }

    // Check if AI is configured
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'AI service is not configured',
      });
    }

    // Generate summary
    const summary = await aiSummaryService.generateSummaryFromPatientDocuments(
      patientId,
      doctorId,
      documentIds
    );

    res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    console.error('Patient Summary Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error generating patient summary',
      error: error.message,
    });
  }
};

/**
 * Get patient summaries
 * GET /api/ai/patient-summary/:patientId
 */
export const getPatientSummaries = async (req, res) => {
  try {
    const { patientId } = req.params;
    const limit = parseInt(req.query.limit) || 10;

    const summaries = await aiSummaryService.getPatientSummaries(patientId, limit);

    res.json({
      success: true,
      data: summaries,
      count: summaries.length,
    });
  } catch (error) {
    console.error('Get Patient Summaries Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error fetching patient summaries',
      error: error.message,
    });
  }
};

/**
 * Get latest patient summary
 * GET /api/ai/patient-summary/:patientId/latest
 */
export const getLatestPatientSummary = async (req, res) => {
  try {
    const { patientId } = req.params;

    const summary = await aiSummaryService.getLatestPatientSummary(patientId);

    if (!summary) {
      return res.status(404).json({
        success: false,
        message: 'No summary found for this patient',
      });
    }

    res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    console.error('Get Latest Patient Summary Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error fetching latest patient summary',
      error: error.message,
    });
  }
};

/**
 * Get summary by ID
 * GET /api/ai/summary/:summaryId
 */
export const getSummaryById = async (req, res) => {
  try {
    const { summaryId } = req.params;

    const summary = await aiSummaryService.getSummaryById(summaryId);

    if (!summary) {
      return res.status(404).json({
        success: false,
        message: 'Summary not found',
      });
    }

    res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    console.error('Get Summary Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error fetching summary',
      error: error.message,
    });
  }
};

/**
 * Delete summary
 * DELETE /api/ai/summary/:summaryId
 */
export const deleteSummary = async (req, res) => {
  try {
    const { summaryId } = req.params;
    const doctorId = req.user.userId;

    await aiSummaryService.deleteSummary(summaryId, doctorId);

    res.json({
      success: true,
      message: 'Summary deleted successfully',
    });
  } catch (error) {
    console.error('Delete Summary Error:', error);
    
    const statusCode = error.message.includes('not found') ? 404 : 
                       error.message.includes('Unauthorized') ? 403 : 500;
    
    res.status(statusCode).json({
      success: false,
      message: 'Error deleting summary',
      error: error.message,
    });
  }
};

/**
 * Get doctor's summaries
 * GET /api/ai/my-summaries
 */
export const getDoctorSummaries = async (req, res) => {
  try {
    const doctorId = req.user.userId;
    const limit = parseInt(req.query.limit) || 10;

    const summaries = await aiSummaryService.getDoctorSummaries(doctorId, limit);

    res.json({
      success: true,
      data: summaries,
      count: summaries.length,
    });
  } catch (error) {
    console.error('Get Doctor Summaries Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error fetching doctor summaries',
      error: error.message,
    });
  }
};

/**
 * Get medicine information
 * POST /api/ai/medicine-info
 * 
 * Body:
 * {
 *   "medicineName": "Medicine name or brand",
 *   "detailLevel": "basic" | "detailed"  // optional, default: "basic"
 * }
 * 
 * @description Provides information about a medicine including uses, dosage, side effects
 * @access All authenticated users (PATIENT, DOCTOR, ADMIN, SYS_ADMIN)
 */
export const getMedicineInfo = async (req, res) => {
  try {
    const { medicineName, detailLevel = 'basic' } = req.body;

    // Validate medicine name
    if (!medicineName || typeof medicineName !== 'string' || medicineName.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Medicine name is required and must be a non-empty string',
      });
    }

    // Check if AI is configured
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'AI service is not configured',
      });
    }

    // Craft the Gemini prompt based on detail level
    let prompt;
    
    if (detailLevel === 'detailed') {
      prompt = `Provide detailed information about the medicine: ${medicineName}

Please structure your response with the following sections:

1. **Generic/Brand Name**: Identify if this is a brand name or generic name, and provide both if available.

2. **Primary Uses**: What is this medicine prescribed for? List the main conditions and diseases it treats.

3. **How It Works**: Explain the mechanism of action in simple terms.

4. **Dosage Information**: Provide general dosage guidelines (note that actual dosage must be prescribed by a doctor).

5. **Common Side Effects**: List the most common side effects patients may experience.

6. **Serious Side Effects**: Mention any serious side effects that require immediate medical attention.

7. **Precautions and Warnings**: Include important warnings, contraindications, and who should avoid this medication.

8. **Drug Interactions**: Mention if there are common drug interactions to be aware of.

9. **Storage**: How should this medicine be stored?

IMPORTANT: Include a clear disclaimer that this information is for educational purposes only and is not a substitute for professional medical advice. Always consult a healthcare provider before starting, stopping, or changing any medication.`;
    } else {
      // Basic level
      prompt = `Provide basic information about the medicine: ${medicineName}

Please include:
- What is this medicine for? (main uses)
- How does it work? (in simple terms)
- Common side effects to be aware of
- Important precautions or warnings
- Who should avoid this medication?

Keep the response concise and easy to understand for a general audience.

IMPORTANT: Include a disclaimer that this is educational information only and not medical advice. Always consult a healthcare professional before taking any medication.`;
    }

    // Generate medicine information with moderate temperature for balanced accuracy and readability
    const information = await generateText(prompt, {
      temperature: 0.3,  // Low temperature for more factual, consistent responses
      maxOutputTokens: detailLevel === 'detailed' ? 1500 : 800,
    });

    res.json({
      success: true,
      data: {
        medicineName,
        detailLevel,
        information,
      },
      disclaimer: 'This information is for educational purposes only and is not a substitute for professional medical advice. Always consult your healthcare provider before taking any medication.',
    });
  } catch (error) {
    console.error('Medicine Info Error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error fetching medicine information',
      error: error.message,
    });
  }
};

export default {
  getAIStatus,
  generateAIText,
  generateMedicalSummary,
  generatePatientEducation,
  analyzeSymptoms,
  generatePatientSummary,
  getPatientSummaries,
  getLatestPatientSummary,
  getSummaryById,
  deleteSummary,
  getDoctorSummaries,
  getMedicineInfo,
};
