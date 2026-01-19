/**
 * Migration Script: Fix Document Storage Keys
 * 
 * This script updates existing documents that have the old storageKey format
 * (documents/{patientId}/{timestamp}-{random}.pdf) to match the actual
 * multer filename (file-{timestamp}-{random}.pdf) that exists in uploads folder.
 * 
 * Run with: node scripts/fixDocumentStorageKeys.js
 */

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MedicalDocument } from '../src/models/index.js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ MongoDB Connected');
  } catch (error) {
    console.error('❌ MongoDB Connection Error:', error);
    process.exit(1);
  }
};

// Get list of actual files in uploads folder
const getUploadedFiles = () => {
  const uploadsDir = path.join(__dirname, '../uploads');
  if (!fs.existsSync(uploadsDir)) {
    console.error('❌ Uploads directory not found:', uploadsDir);
    return [];
  }
  
  const files = fs.readdirSync(uploadsDir);
  console.log(`\n📁 Found ${files.length} files in uploads folder`);
  return files;
};

// Extract timestamp from different filename formats
const extractTimestamp = (filename) => {
  // For multer format: file-{timestamp}-{random}.pdf
  const multerMatch = filename.match(/file-(\d+)-/);
  if (multerMatch) {
    return parseInt(multerMatch[1]);
  }
  
  // For custom format: {timestamp}-{random}.pdf
  const customMatch = filename.match(/(\d+)-/);
  if (customMatch) {
    return parseInt(customMatch[1]);
  }
  
  return null;
};

// Find best matching file for a document
const findMatchingFile = (document, uploadedFiles) => {
  const storageKey = document.storageKey;
  
  // Extract timestamp from storageKey
  // Format: documents/{patientId}/{timestamp}-{random}.pdf
  const keyTimestamp = extractTimestamp(storageKey);
  
  if (!keyTimestamp) {
    console.log(`  ⚠️  Could not extract timestamp from storageKey: ${storageKey}`);
    return null;
  }
  
  // Find files with matching or close timestamp (within 5 seconds)
  const matches = uploadedFiles.filter(file => {
    const fileTimestamp = extractTimestamp(file);
    if (!fileTimestamp) return false;
    
    const timeDiff = Math.abs(fileTimestamp - keyTimestamp);
    return timeDiff < 5000; // Within 5 seconds
  });
  
  if (matches.length === 0) {
    console.log(`  ⚠️  No matching file found for timestamp ${keyTimestamp}`);
    return null;
  }
  
  if (matches.length > 1) {
    console.log(`  ⚠️  Multiple matches found: ${matches.join(', ')}`);
    // Return the closest match
    matches.sort((a, b) => {
      const aTime = extractTimestamp(a);
      const bTime = extractTimestamp(b);
      const aDiff = Math.abs(aTime - keyTimestamp);
      const bDiff = Math.abs(bTime - keyTimestamp);
      return aDiff - bDiff;
    });
  }
  
  return matches[0];
};

// Main migration function
const migrate = async () => {
  try {
    console.log('\n🔄 Starting migration...\n');
    
    // Get all documents
    const documents = await MedicalDocument.find({});
    console.log(`📄 Found ${documents.length} documents in database\n`);
    
    if (documents.length === 0) {
      console.log('✅ No documents to migrate');
      return;
    }
    
    // Get uploaded files
    const uploadedFiles = getUploadedFiles();
    
    if (uploadedFiles.length === 0) {
      console.log('❌ No files in uploads folder');
      return;
    }
    
    // Process each document
    let updatedCount = 0;
    let errorCount = 0;
    let skippedCount = 0;
    
    for (const doc of documents) {
      console.log(`\n📄 Processing document ${doc._id}:`);
      console.log(`  Current storageKey: ${doc.storageKey}`);
      
      // Skip if already using multer format
      if (doc.storageKey.startsWith('file-')) {
        console.log(`  ✓ Already using multer format, skipping`);
        skippedCount++;
        continue;
      }
      
      // Find matching file
      const matchingFile = findMatchingFile(doc, uploadedFiles);
      
      if (!matchingFile) {
        console.log(`  ❌ Could not find matching file`);
        errorCount++;
        continue;
      }
      
      console.log(`  ✓ Found matching file: ${matchingFile}`);
      
      // Update document
      doc.storageKey = matchingFile;
      await doc.save();
      
      console.log(`  ✅ Updated storageKey to: ${matchingFile}`);
      updatedCount++;
    }
    
    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 Migration Summary:');
    console.log('='.repeat(60));
    console.log(`✅ Updated: ${updatedCount}`);
    console.log(`⏭️  Skipped: ${skippedCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log(`📄 Total: ${documents.length}`);
    console.log('='.repeat(60) + '\n');
    
  } catch (error) {
    console.error('❌ Migration error:', error);
    throw error;
  }
};

// Run migration
(async () => {
  try {
    await connectDB();
    await migrate();
    console.log('✅ Migration completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
})();
