/**
 * AI Summary Service
 * 
 * Handles creation and management of AI-generated patient summaries
 */

import { generateText } from '../config/gemini.js';
import {
  generatePatientDocumentSummaryPrompt,
  generateMultiDocumentSummaryPrompt,
  parseSummaryResponse,
  validateDocumentText,
} from '../prompts/patientDocumentSummary.prompt.js';
import { AISummary, MedicalDocument } from '../models/index.js';
import { prepareDocumentsForAI } from '../utils/documentTextUtil.js';

/**
 * Generate summary from a single document
 * 
 * @param {string} patientId - Patient ID
 * @param {string} doctorId - Doctor ID
 * @param {string} documentText - Document text to summarize
 * @returns {Promise<Object>} - Created AI summary
 */
export async function generateDocumentSummary(patientId, doctorId, documentText) {
  // Validate input
  validateDocumentText(documentText);

  // Generate prompt
  const prompt = generatePatientDocumentSummaryPrompt(documentText);

  // Call Gemini API
  const response = await generateText(prompt, {
    temperature: 0.3,
    maxOutputTokens: 1024,
  });

  // Parse response
  const { summaryText, keyPoints, riskFlags } = parseSummaryResponse(response);

  // Create and save summary
  const summary = new AISummary({
    patientId,
    doctorId,
    source: 'documents',
    summaryText,
    keyPoints,
    riskFlags,
    model: 'gemini-1.5-flash',
  });

  await summary.save();

  return summary;
}

/**
 * Generate summary from multiple documents
 * 
 * @param {string} patientId - Patient ID
 * @param {string} doctorId - Doctor ID
 * @param {Array<Object>} documents - Array of document objects with text and filename
 * @returns {Promise<Object>} - Created AI summary
 */
export async function generateMultiDocumentSummary(patientId, doctorId, documents) {
  if (!documents || !Array.isArray(documents) || documents.length === 0) {
    throw new Error('Documents array is required and must not be empty');
  }

  // Validate each document
  documents.forEach((doc, index) => {
    if (!doc.text) {
      throw new Error(`Document at index ${index} is missing text`);
    }
    validateDocumentText(doc.text);
  });

  // Generate prompt
  const prompt = generateMultiDocumentSummaryPrompt(documents);

  // Call Gemini API
  const response = await generateText(prompt, {
    temperature: 0.3,
    maxOutputTokens: 1500,
  });

  // Parse response
  const { summaryText, keyPoints, riskFlags } = parseSummaryResponse(response);

  // Create and save summary
  const summary = new AISummary({
    patientId,
    doctorId,
    source: 'documents',
    summaryText,
    keyPoints,
    riskFlags,
    model: 'gemini-1.5-flash',
  });

  await summary.save();

  return summary;
}

/**
 * Generate summary from patient's medical documents
 * 
 * @param {string} patientId - Patient ID
 * @param {string} doctorId - Doctor ID
 * @param {Array<string>} documentIds - Optional array of specific document IDs
 * @returns {Promise<Object>} - Created AI summary
 */
export async function generateSummaryFromPatientDocuments(
  patientId,
  doctorId,
  documentIds = null
) {
  // Fetch patient documents
  let query = { patient: patientId };
  if (documentIds && documentIds.length > 0) {
    query._id = { $in: documentIds };
  }

  const documents = await MedicalDocument.find(query)
    .sort({ createdAt: -1 })
    .limit(10);

  if (documents.length === 0) {
    throw new Error('No documents found for this patient');
  }

  // Prepare documents for AI processing with smart concatenation
  const prepared = prepareDocumentsForAI(documents, {
    maxLength: 45000, // Leave room for prompt overhead
    maxPerDocument: 8000,
    sortByDate: true,
  });

  console.log(`Processing ${prepared.documentsProcessed} documents, ${prepared.charactersUsed} characters`);

  // Validate the concatenated text
  validateDocumentText(prepared.text);

  // Generate summary using the prepared text
  const prompt = generatePatientDocumentSummaryPrompt(prepared.text);
  
  const response = await generateText(prompt, {
    temperature: 0.3,
    maxOutputTokens: 1500,
  });

  const { summaryText, keyPoints, riskFlags } = parseSummaryResponse(response);

  // Create and save summary
  const summary = new AISummary({
    patientId,
    doctorId,
    source: 'documents',
    summaryText,
    keyPoints,
    riskFlags,
    model: 'gemini-1.5-flash',
  });

  await summary.save();

  return summary;
}

/**
 * Get summaries for a patient
 * 
 * @param {string} patientId - Patient ID
 * @param {number} limit - Maximum number of summaries to return
 * @returns {Promise<Array>} - Array of AI summaries
 */
export async function getPatientSummaries(patientId, limit = 10) {
  return await AISummary.getByPatient(patientId, limit);
}

/**
 * Get summaries created by a doctor
 * 
 * @param {string} doctorId - Doctor ID
 * @param {number} limit - Maximum number of summaries to return
 * @returns {Promise<Array>} - Array of AI summaries
 */
export async function getDoctorSummaries(doctorId, limit = 10) {
  return await AISummary.getByDoctor(doctorId, limit);
}

/**
 * Get latest summary for a patient
 * 
 * @param {string} patientId - Patient ID
 * @returns {Promise<Object|null>} - Latest AI summary or null
 */
export async function getLatestPatientSummary(patientId) {
  return await AISummary.getLatestForPatient(patientId);
}

/**
 * Get summary by ID
 * 
 * @param {string} summaryId - Summary ID
 * @returns {Promise<Object|null>} - AI summary or null
 */
export async function getSummaryById(summaryId) {
  const summary = await AISummary.findById(summaryId);
  if (summary) {
    await summary.getPopulated();
  }
  return summary;
}

/**
 * Delete a summary
 * 
 * @param {string} summaryId - Summary ID
 * @param {string} doctorId - Doctor ID (for authorization)
 * @returns {Promise<boolean>} - True if deleted
 */
export async function deleteSummary(summaryId, doctorId) {
  const summary = await AISummary.findById(summaryId);
  
  if (!summary) {
    throw new Error('Summary not found');
  }

  if (summary.doctorId.toString() !== doctorId) {
    throw new Error('Unauthorized: You can only delete your own summaries');
  }

  await summary.deleteOne();
  return true;
}

export default {
  generateDocumentSummary,
  generateMultiDocumentSummary,
  generateSummaryFromPatientDocuments,
  getPatientSummaries,
  getDoctorSummaries,
  getLatestPatientSummary,
  getSummaryById,
  deleteSummary,
};
