import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Gemini AI Configuration
 * 
 * This module provides a reusable Gemini AI client and helper functions
 * for generating text using Google's Generative AI API.
 */

// Validate API key
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.warn('⚠️  GEMINI_API_KEY not found in environment variables');
}

// Initialize the Gemini AI client
let genAI = null;
let model = null;

if (GEMINI_API_KEY) {
  try {
    genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    // Using gemini-1.5-flash model - faster and cost-effective for most tasks
    // Alternative: 'gemini-1.5-pro' for more complex reasoning
    model = genAI.getGenerativeModel({ model: 'gemini-3-flash-preview' });
    console.log('✅ Gemini AI client initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize Gemini AI client:', error.message);
  }
}

/**
 * Generate text using Gemini AI
 * 
 * @param {string} prompt - The prompt to send to Gemini
 * @param {Object} options - Optional configuration
 * @param {number} options.temperature - Controls randomness (0.0 to 1.0)
 * @param {number} options.maxOutputTokens - Maximum length of response
 * @param {number} options.topK - Top-k sampling parameter
 * @param {number} options.topP - Top-p (nucleus) sampling parameter
 * @returns {Promise<string>} - The generated text response
 * @throws {Error} - If API key is missing or API call fails
 */
export const generateText = async (prompt, options = {}) => {
  try {
    // Check if API key is configured
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured in environment variables');
    }

    // Check if client is initialized
    if (!model) {
      throw new Error('Gemini AI client is not initialized');
    }

    // Validate prompt
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      throw new Error('Prompt must be a non-empty string');
    }

    // Set default generation config
    const generationConfig = {
      temperature: options.temperature ?? 0.7,
      maxOutputTokens: options.maxOutputTokens ?? 1024,
      topK: options.topK ?? 40,
      topP: options.topP ?? 0.95,
    };

    // Generate content
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    });

    const response = result.response;
    const text = response.text();

    if (!text) {
      throw new Error('No text generated from Gemini API');
    }

    return text;
  } catch (error) {
    // Handle specific API errors
    if (error.message?.includes('API key')) {
      throw new Error(`Gemini API authentication failed: ${error.message}`);
    } else if (error.message?.includes('quota')) {
      throw new Error('Gemini API quota exceeded. Please try again later.');
    } else if (error.message?.includes('safety')) {
      throw new Error('Content was blocked by Gemini safety filters');
    } else if (error.status === 429) {
      throw new Error('Rate limit exceeded. Please try again later.');
    } else if (error.status === 500 || error.status === 503) {
      throw new Error('Gemini API service temporarily unavailable');
    }

    // Re-throw with more context
    throw new Error(`Gemini API error: ${error.message}`);
  }
};

/**
 * Generate text with streaming support
 * 
 * @param {string} prompt - The prompt to send to Gemini
 * @param {Object} options - Optional configuration
 * @returns {Promise<AsyncGenerator<string>>} - Async generator yielding text chunks
 * @throws {Error} - If API key is missing or API call fails
 */
export const generateTextStream = async function* (prompt, options = {}) {
  try {
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured in environment variables');
    }

    if (!model) {
      throw new Error('Gemini AI client is not initialized');
    }

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      throw new Error('Prompt must be a non-empty string');
    }

    const generationConfig = {
      temperature: options.temperature ?? 0.7,
      maxOutputTokens: options.maxOutputTokens ?? 1024,
      topK: options.topK ?? 40,
      topP: options.topP ?? 0.95,
    };

    const result = await model.generateContentStream({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    });

    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      if (chunkText) {
        yield chunkText;
      }
    }
  } catch (error) {
    throw new Error(`Gemini API streaming error: ${error.message}`);
  }
};

/**
 * Check if Gemini AI is properly configured
 * 
 * @returns {boolean} - True if API key is configured and client is initialized
 */
export const isGeminiConfigured = () => {
  return !!(GEMINI_API_KEY && model);
};

/**
 * Get the Gemini AI client instance
 * 
 * @returns {GoogleGenerativeAI|null} - The Gemini AI client or null if not initialized
 */
export const getGeminiClient = () => {
  return genAI;
};

/**
 * Get the Gemini model instance
 * 
 * @returns {Object|null} - The Gemini model or null if not initialized
 */
export const getGeminiModel = () => {
  return model;
};

export default {
  generateText,
  generateTextStream,
  isGeminiConfigured,
  getGeminiClient,
  getGeminiModel,
};
