/**
 * Patient AI Summary Controller
 * 
 * Handles AI-powered summary generation for patient documents
 */

import * as aiSummaryService from '../services/aiSummaryService.js';
import { MedicalDocument } from '../models/index.js';
import { isGeminiConfigured } from '../config/gemini.js';

/**
 * Generate AI summary for a patient
 * POST /api/patients/:id/ai-summary
 * 
 * @description Generates an AI-powered summary of patient's medical documents
 * @access DOCTOR (with consent)
 * 
 * Flow:
 * 1. Read patientId from params
 * 2. Verify doctor has consent (handled by middleware)
 * 3. Check if summary already exists
 * 4. Fetch patient documents
 * 5. Extract and concatenate text
 * 6. Call Gemini summarization
 * 7. Store AI summary in MongoDB
 * 8. Return summary
 */
export const generatePatientAISummary = async (req, res) => {
  try {
    const patientId = req.params.id;
    const doctorId = req.user.userId;
    const forceRegenerate = req.query.force === 'true';

    // Validate patientId
    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID is required',
      });
    }

    // Check if AI service is configured
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'AI service is not configured. Please contact administrator.',
      });
    }

    // Check if summary already exists (unless force regenerate)
    if (!forceRegenerate) {
      const existingSummary = await aiSummaryService.getLatestPatientSummary(patientId);
      
      if (existingSummary) {
        console.log(`Returning existing AI summary for patient ${patientId}`);
        return res.json({
          success: true,
          message: 'AI summary retrieved (existing)',
          data: existingSummary,
          cached: true,
        });
      }
    }

    // Check if patient has any documents
    const documentCount = await MedicalDocument.countDocuments({ patient: patientId });
    
    if (documentCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'No documents found for this patient. Upload documents first.',
      });
    }

    console.log(`Generating AI summary for patient ${patientId} (${documentCount} documents)`);

    // Generate AI summary
    // This will:
    // - Fetch patient documents
    // - Extract and concatenate text
    // - Call Gemini API
    // - Store summary in MongoDB
    const summary = await aiSummaryService.generateSummaryFromPatientDocuments(
      patientId,
      doctorId
    );

    res.status(201).json({
      success: true,
      message: forceRegenerate 
        ? 'AI summary regenerated successfully' 
        : 'AI summary generated successfully',
      data: summary,
      cached: false,
    });
  } catch (error) {
    console.error('Error generating patient AI summary:', error);

    // Handle specific errors
    if (error.message.includes('No documents found')) {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    if (error.message.includes('too short')) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient document text to generate summary. Please ensure documents have extractable text.',
      });
    }

    if (error.message.includes('Gemini API')) {
      return res.status(503).json({
        success: false,
        message: 'AI service error. Please try again later.',
        error: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error generating AI summary',
      error: error.message,
    });
  }
};

/**
 * Get AI summary for a patient
 * GET /api/patients/:id/ai-summary
 * 
 * @description Retrieves the latest AI summary for a patient
 * @access DOCTOR (with consent)
 */
export const getPatientAISummary = async (req, res) => {
  try {
    const patientId = req.params.id;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID is required',
      });
    }

    const summary = await aiSummaryService.getLatestPatientSummary(patientId);

    if (!summary) {
      return res.status(404).json({
        success: false,
        message: 'No AI summary found for this patient. Generate one first.',
      });
    }

    res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    console.error('Error retrieving patient AI summary:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error retrieving AI summary',
      error: error.message,
    });
  }
};

/**
 * Get all AI summaries for a patient
 * GET /api/patients/:id/ai-summary/history
 * 
 * @description Retrieves all AI summaries for a patient (history)
 * @access DOCTOR (with consent)
 */
export const getPatientAISummaryHistory = async (req, res) => {
  try {
    const patientId = req.params.id;
    const limit = parseInt(req.query.limit) || 10;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID is required',
      });
    }

    const summaries = await aiSummaryService.getPatientSummaries(patientId, limit);

    res.json({
      success: true,
      data: summaries,
      count: summaries.length,
    });
  } catch (error) {
    console.error('Error retrieving patient AI summary history:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error retrieving AI summary history',
      error: error.message,
    });
  }
};

/**
 * Delete AI summary
 * DELETE /api/patients/:id/ai-summary/:summaryId
 * 
 * @description Deletes a specific AI summary
 * @access DOCTOR (with consent, must be creator)
 */
export const deletePatientAISummary = async (req, res) => {
  try {
    const { id: patientId, summaryId } = req.params;
    const doctorId = req.user.userId;

    if (!patientId || !summaryId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID and Summary ID are required',
      });
    }

    await aiSummaryService.deleteSummary(summaryId, doctorId);

    res.json({
      success: true,
      message: 'AI summary deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting patient AI summary:', error);
    
    const statusCode = error.message.includes('not found') ? 404 
                     : error.message.includes('Unauthorized') ? 403 
                     : 500;
    
    res.status(statusCode).json({
      success: false,
      message: 'Error deleting AI summary',
      error: error.message,
    });
  }
};

export default {
  generatePatientAISummary,
  getPatientAISummary,
  getPatientAISummaryHistory,
  deletePatientAISummary,
};
