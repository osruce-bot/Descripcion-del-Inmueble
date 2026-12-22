import mammoth from 'mammoth';
import type { AttachmentFile } from '../types';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function processUploadedFile(file: File): Promise<AttachmentFile> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return {
      id,
      name: file.name,
      mimeType: file.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: file.size,
      extractedText: result.value.trim(),
    };
  }

  if (
    file.type.startsWith('text/') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.csv')
  ) {
    const text = await file.text();
    return {
      id,
      name: file.name,
      mimeType: file.type || 'text/plain',
      size: file.size,
      extractedText: text.trim(),
    };
  }

  // PDF, images, etc. -> send as base64 inlineData to Gemini
  const buffer = await file.arrayBuffer();
  return {
    id,
    name: file.name,
    mimeType: file.type || 'application/pdf',
    size: file.size,
    base64Data: arrayBufferToBase64(buffer),
  };
}
