/**
 * Document Text Concatenation Utility
 * 
 * Handles concatenation of text from multiple patient documents
 * with smart length limiting to avoid token overflow
 */

/**
 * Extract and concatenate text from patient documents
 * 
 * @param {Array<Object>} documents - Array of MedicalDocument objects
 * @param {Object} options - Configuration options
 * @param {number} options.maxLength - Maximum total length (default: 50000 characters)
 * @param {number} options.maxPerDocument - Maximum length per document (default: 10000 characters)
 * @param {boolean} options.includeMetadata - Include document metadata (default: true)
 * @param {string} options.separator - Separator between documents (default: '\n\n---\n\n')
 * @returns {string} - Concatenated text
 */
export function concatenateDocumentTexts(documents, options = {}) {
  const {
    maxLength = 50000,
    maxPerDocument = 10000,
    includeMetadata = true,
    separator = '\n\n---\n\n',
  } = options;

  if (!documents || !Array.isArray(documents) || documents.length === 0) {
    return '';
  }

  const parts = [];
  let currentLength = 0;

  for (const doc of documents) {
    // Check if we've reached the max total length
    if (currentLength >= maxLength) {
      break;
    }

    // Extract text from document
    const text = extractTextFromDocument(doc);
    
    if (!text || text.length === 0) {
      continue;
    }

    // Limit individual document length
    const truncatedText = text.length > maxPerDocument 
      ? text.substring(0, maxPerDocument) + '...' 
      : text;

    // Build document section
    let section = '';
    
    if (includeMetadata) {
      const metadata = buildDocumentMetadata(doc);
      section = `${metadata}\n${truncatedText}`;
    } else {
      section = truncatedText;
    }

    // Check if adding this section would exceed max length
    const sectionLength = section.length + separator.length;
    if (currentLength + sectionLength > maxLength) {
      // Add partial section if there's room
      const remainingSpace = maxLength - currentLength - separator.length;
      if (remainingSpace > 100) {
        section = section.substring(0, remainingSpace) + '...';
        parts.push(section);
      }
      break;
    }

    parts.push(section);
    currentLength += sectionLength;
  }

  return parts.join(separator);
}

/**
 * Extract text from a single document
 * 
 * @param {Object} doc - MedicalDocument object
 * @returns {string} - Extracted text
 */
function extractTextFromDocument(doc) {
  const textParts = [];

  // Priority 1: Extracted text from PDF
  if (doc.extractedText && doc.extractedText.trim().length > 0) {
    textParts.push(doc.extractedText.trim());
  }

  // Priority 2: Description field
  if (doc.description && doc.description.trim().length > 0) {
    textParts.push(`Description: ${doc.description.trim()}`);
  }

  // Priority 3: Notes field (if exists)
  if (doc.notes && doc.notes.trim().length > 0) {
    textParts.push(`Notes: ${doc.notes.trim()}`);
  }

  return textParts.join('\n\n');
}

/**
 * Build metadata header for a document
 * 
 * @param {Object} doc - MedicalDocument object
 * @returns {string} - Formatted metadata
 */
function buildDocumentMetadata(doc) {
  const metadata = [];

  // Document type
  if (doc.type) {
    metadata.push(`Type: ${doc.type}`);
  }

  // Filename
  if (doc.fileMeta && doc.fileMeta.originalName) {
    metadata.push(`File: ${doc.fileMeta.originalName}`);
  }

  // Upload date
  if (doc.createdAt) {
    const date = new Date(doc.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    metadata.push(`Date: ${date}`);
  }

  // Text extraction status
  if (doc.textExtracted) {
    metadata.push('Text: Extracted from PDF');
  }

  return `[DOCUMENT: ${metadata.join(' | ')}]`;
}

/**
 * Get documents summary statistics
 * 
 * @param {Array<Object>} documents - Array of MedicalDocument objects
 * @returns {Object} - Summary statistics
 */
export function getDocumentTextStats(documents) {
  if (!documents || !Array.isArray(documents)) {
    return {
      totalDocuments: 0,
      documentsWithText: 0,
      totalCharacters: 0,
      averageLength: 0,
      documentsWithExtractedText: 0,
    };
  }

  let documentsWithText = 0;
  let totalCharacters = 0;
  let documentsWithExtractedText = 0;

  for (const doc of documents) {
    const text = extractTextFromDocument(doc);
    if (text && text.length > 0) {
      documentsWithText++;
      totalCharacters += text.length;
    }
    if (doc.textExtracted && doc.extractedText) {
      documentsWithExtractedText++;
    }
  }

  return {
    totalDocuments: documents.length,
    documentsWithText,
    totalCharacters,
    averageLength: documentsWithText > 0 ? Math.round(totalCharacters / documentsWithText) : 0,
    documentsWithExtractedText,
  };
}

/**
 * Filter documents by type
 * 
 * @param {Array<Object>} documents - Array of MedicalDocument objects
 * @param {Array<string>} types - Document types to include
 * @returns {Array<Object>} - Filtered documents
 */
export function filterDocumentsByType(documents, types) {
  if (!documents || !Array.isArray(documents) || !types || types.length === 0) {
    return documents || [];
  }

  return documents.filter(doc => doc.type && types.includes(doc.type));
}

/**
 * Sort documents by date (newest first)
 * 
 * @param {Array<Object>} documents - Array of MedicalDocument objects
 * @returns {Array<Object>} - Sorted documents
 */
export function sortDocumentsByDate(documents) {
  if (!documents || !Array.isArray(documents)) {
    return [];
  }

  return [...documents].sort((a, b) => {
    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return dateB - dateA; // Newest first
  });
}

/**
 * Prepare documents for AI processing
 * 
 * @param {Array<Object>} documents - Array of MedicalDocument objects
 * @param {Object} options - Configuration options
 * @returns {Object} - Prepared data for AI
 */
export function prepareDocumentsForAI(documents, options = {}) {
  const {
    maxLength = 50000,
    maxPerDocument = 10000,
    sortByDate = true,
    filterTypes = null,
  } = options;

  // Filter by type if specified
  let processedDocs = filterTypes 
    ? filterDocumentsByType(documents, filterTypes) 
    : documents;

  // Sort by date if requested
  if (sortByDate) {
    processedDocs = sortDocumentsByDate(processedDocs);
  }

  // Get statistics
  const stats = getDocumentTextStats(processedDocs);

  // Concatenate texts
  const concatenatedText = concatenateDocumentTexts(processedDocs, {
    maxLength,
    maxPerDocument,
    includeMetadata: true,
  });

  return {
    text: concatenatedText,
    stats,
    documentsProcessed: processedDocs.length,
    charactersUsed: concatenatedText.length,
  };
}

export default {
  concatenateDocumentTexts,
  getDocumentTextStats,
  filterDocumentsByType,
  sortDocumentsByDate,
  prepareDocumentsForAI,
};
