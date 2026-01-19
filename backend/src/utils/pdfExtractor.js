/**
 * PDF Text Extraction Utility
 * 
 * Extracts text from text-based PDFs using pdf-parse
 */

/**
 * Extract text from a PDF buffer
 * 
 * @param {Buffer} pdfBuffer - PDF file as a Buffer
 * @returns {Promise<string>} - Extracted text (trimmed, max 6000 characters)
 */
export async function extractTextFromPDF(pdfBuffer) {
  try {
    // Validate input
    if (!pdfBuffer || !Buffer.isBuffer(pdfBuffer)) {
      console.warn('Invalid PDF buffer provided');
      return '';
    }

    if (pdfBuffer.length === 0) {
      console.warn('Empty PDF buffer provided');
      return '';
    }

    // Import pdf-parse dynamically to handle CommonJS/ESM interop
    const { createRequire } = await import('module');
    const require = createRequire(import.meta.url);
    const { PDFParse } = require('pdf-parse');
    
    // Create parser instance with buffer
    const parser = new PDFParse({ data: pdfBuffer });
    
    // Extract text
    const result = await parser.getText();
    
    // Clean up resources
    await parser.destroy();
    
    let text = result.text || '';

    // Trim whitespace
    text = text.trim();

    // Limit to 6000 characters
    if (text.length > 6000) {
      text = text.substring(0, 6000);
    }

    return text;
  } catch (error) {
    // Fail gracefully - log error but return empty string
    console.error('PDF text extraction failed:', error.message);
    return '';
  }
}

/**
 * Extract metadata from a PDF buffer
 * 
 * @param {Buffer} pdfBuffer - PDF file as a Buffer
 * @returns {Promise<Object>} - PDF metadata
 */
export async function extractPDFMetadata(pdfBuffer) {
  try {
    if (!pdfBuffer || !Buffer.isBuffer(pdfBuffer)) {
      return null;
    }

    // Import pdf-parse dynamically
    const { createRequire } = await import('module');
    const require = createRequire(import.meta.url);
    const { PDFParse } = require('pdf-parse');

    // Create parser instance
    const parser = new PDFParse({ data: pdfBuffer });
    
    // Get metadata
    const result = await parser.getText();
    
    // Clean up
    await parser.destroy();

    return {
      numPages: result.numPages || 0,
      info: result.info || {},
      metadata: result.metadata || null,
      version: result.version || null,
    };
  } catch (error) {
    console.error('PDF metadata extraction failed:', error.message);
    return null;
  }
}

/**
 * Check if a buffer is a valid PDF
 * 
 * @param {Buffer} buffer - File buffer to check
 * @returns {boolean} - True if buffer starts with PDF header
 */
export function isPDF(buffer) {
  try {
    if (!buffer || !Buffer.isBuffer(buffer) || buffer.length < 4) {
      return false;
    }

    // Check for PDF header: %PDF
    const header = buffer.slice(0, 4).toString('ascii');
    return header === '%PDF';
  } catch (error) {
    return false;
  }
}

export default {
  extractTextFromPDF,
  extractPDFMetadata,
  isPDF,
};
