/**
 * Utility to create corrupted or invalid files for testing
 * These files can be used to test error handling in file upload scenarios
 */

/**
 * Create a corrupted PDF file (valid PDF header but invalid content)
 * @returns {File} A corrupted PDF file
 */
export function createCorruptedPDF() {
  // Valid PDF header but corrupted content
  const pdfHeader = '%PDF-1.4\n';
  const corruptedContent = 'corrupted binary data 0x00 0x01 0x02\n';
  const pdfFooter = '%%EOF';

  const content = pdfHeader + corruptedContent + pdfFooter;
  return new File([content], 'corrupted_document.pdf', { type: 'application/pdf' });
}

/**
 * Create an empty file with PDF extension
 * @returns {File} An empty PDF file
 */
export function createEmptyPDF() {
  return new File([''], 'empty_document.pdf', { type: 'application/pdf' });
}

/**
 * Create a file with invalid data
 * @returns {File} A file with random binary data
 */
export function createInvalidFile() {
  const invalidData = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0xFF]);
  return new File([invalidData], 'invalid_document.bin', { type: 'application/octet-stream' });
}

/**
 * Create a text file disguised as PDF
 * @returns {File} A text file with PDF extension
 */
export function createTextAsPDF() {
  const content = 'This is just plain text, not a PDF file.';
  return new File([content], 'text_as_pdf.pdf', { type: 'text/plain' });
}

/**
 * Create a file that's too large
 * @param {number} sizeInMB - Size of file in MB (default 500)
 * @returns {File} A large file
 */
export function createLargeFile(sizeInMB = 500) {
  const sizeInBytes = sizeInMB * 1024 * 1024;
  const chunk = new Uint8Array(1024); // 1KB chunk
  const chunks = [];

  for (let i = 0; i < sizeInBytes / 1024; i++) {
    chunks.push(chunk);
  }

  return new File(chunks, `large_file_${sizeInMB}MB.pdf`, { type: 'application/pdf' });
}
