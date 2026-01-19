/**
 * Patient Document Summary Prompt
 * 
 * Generates structured summaries from patient medical documents
 */

/**
 * Generate a prompt for summarizing patient medical documents
 * 
 * @param {string} documentText - Extracted text from patient documents
 * @returns {string} - Formatted prompt for Gemini API
 */
export function generatePatientDocumentSummaryPrompt(documentText) {
  return `You are a medical document analyzer. Analyze the following patient medical document and provide a structured summary.

RULES:
- Use high-level medical language appropriate for healthcare professionals
- Do NOT provide diagnoses
- Do NOT provide prescriptions or treatment recommendations
- Focus on factual observations and documented information only
- Extract key medical findings, test results, and documented conditions
- Identify potential risk factors based solely on documented information
- Output ONLY valid JSON with no markdown formatting, no code blocks, no explanations

DOCUMENT TEXT:
${documentText}

OUTPUT FORMAT (JSON only):
{
  "summaryText": "A concise professional summary of the document in 2-3 sentences using medical terminology",
  "keyPoints": ["Key finding 1", "Key finding 2", "Key finding 3"],
  "riskFlags": ["Risk factor 1 if any", "Risk factor 2 if any"]
}

Respond with JSON only:`;
}

/**
 * Generate a prompt for summarizing multiple patient documents
 * 
 * @param {Array<{filename: string, text: string}>} documents - Array of documents
 * @returns {string} - Formatted prompt for Gemini API
 */
export function generateMultiDocumentSummaryPrompt(documents) {
  const documentsText = documents
    .map((doc, index) => `DOCUMENT ${index + 1}: ${doc.filename}\n${doc.text}`)
    .join('\n\n---\n\n');

  return `You are a medical document analyzer. Analyze the following patient medical documents and provide a comprehensive structured summary.

RULES:
- Use high-level medical language appropriate for healthcare professionals
- Do NOT provide diagnoses
- Do NOT provide prescriptions or treatment recommendations
- Focus on factual observations and documented information only
- Synthesize information across all documents
- Extract key medical findings, test results, and documented conditions
- Identify potential risk factors based solely on documented information
- Output ONLY valid JSON with no markdown formatting, no code blocks, no explanations

DOCUMENTS:
${documentsText}

OUTPUT FORMAT (JSON only):
{
  "summaryText": "A comprehensive professional summary synthesizing all documents in 3-4 sentences using medical terminology",
  "keyPoints": ["Key finding 1", "Key finding 2", "Key finding 3", "Key finding 4", "Key finding 5"],
  "riskFlags": ["Risk factor 1 if any", "Risk factor 2 if any"]
}

Respond with JSON only:`;
}

/**
 * Generate a prompt for updating an existing summary with new document
 * 
 * @param {string} existingSummary - Existing summary text
 * @param {Array<string>} existingKeyPoints - Existing key points
 * @param {string} newDocumentText - New document to incorporate
 * @returns {string} - Formatted prompt for Gemini API
 */
export function generateUpdateSummaryPrompt(
  existingSummary,
  existingKeyPoints,
  newDocumentText
) {
  return `You are a medical document analyzer. Update the existing patient summary with information from a new document.

RULES:
- Use high-level medical language appropriate for healthcare professionals
- Do NOT provide diagnoses
- Do NOT provide prescriptions or treatment recommendations
- Focus on factual observations and documented information only
- Integrate new information with existing summary
- Keep the most relevant and recent information
- Output ONLY valid JSON with no markdown formatting, no code blocks, no explanations

EXISTING SUMMARY:
${existingSummary}

EXISTING KEY POINTS:
${existingKeyPoints.map((point, i) => `${i + 1}. ${point}`).join('\n')}

NEW DOCUMENT:
${newDocumentText}

OUTPUT FORMAT (JSON only):
{
  "summaryText": "Updated comprehensive summary incorporating new information in 2-3 sentences",
  "keyPoints": ["Updated or new key finding 1", "Updated or new key finding 2", "Updated or new key finding 3"],
  "riskFlags": ["Updated risk factor 1 if any", "Updated risk factor 2 if any"]
}

Respond with JSON only:`;
}

/**
 * Parse the JSON response from Gemini API
 * 
 * @param {string} response - Raw response from Gemini
 * @returns {Object} - Parsed summary object
 * @throws {Error} - If response is not valid JSON
 */
export function parseSummaryResponse(response) {
  try {
    // Remove any markdown code blocks if present
    let cleanedResponse = response.trim();
    
    // Remove ```json and ``` if present
    cleanedResponse = cleanedResponse.replace(/^```json\s*/i, '');
    cleanedResponse = cleanedResponse.replace(/^```\s*/i, '');
    cleanedResponse = cleanedResponse.replace(/\s*```$/i, '');
    
    // Parse JSON
    const parsed = JSON.parse(cleanedResponse);
    
    // Validate required fields
    if (!parsed.summaryText || typeof parsed.summaryText !== 'string') {
      throw new Error('Invalid response: summaryText is required');
    }
    
    // Ensure arrays exist
    parsed.keyPoints = Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [];
    parsed.riskFlags = Array.isArray(parsed.riskFlags) ? parsed.riskFlags : [];
    
    return {
      summaryText: parsed.summaryText.trim(),
      keyPoints: parsed.keyPoints.filter(p => p && typeof p === 'string'),
      riskFlags: parsed.riskFlags.filter(r => r && typeof r === 'string'),
    };
  } catch (error) {
    throw new Error(`Failed to parse summary response: ${error.message}`);
  }
}

/**
 * Validate document text before processing
 * 
 * @param {string} documentText - Document text to validate
 * @throws {Error} - If document text is invalid
 */
export function validateDocumentText(documentText) {
  if (!documentText || typeof documentText !== 'string') {
    throw new Error('Document text must be a non-empty string');
  }
  
  const trimmed = documentText.trim();
  
  if (trimmed.length === 0) {
    throw new Error('Document text cannot be empty');
  }
  
  if (trimmed.length < 50) {
    throw new Error('Document text is too short to generate meaningful summary');
  }
  
  if (trimmed.length > 100000) {
    throw new Error('Document text exceeds maximum length (100,000 characters)');
  }
}

export default {
  generatePatientDocumentSummaryPrompt,
  generateMultiDocumentSummaryPrompt,
  generateUpdateSummaryPrompt,
  parseSummaryResponse,
  validateDocumentText,
};
