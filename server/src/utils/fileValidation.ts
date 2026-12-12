import fs from 'fs';

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
const DOC_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); // OLE2
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // PK..

function hasPrefix(buf: Buffer, prefix: Buffer): boolean {
  return buf.length >= prefix.length && buf.subarray(0, prefix.length).equals(prefix);
}

function isPlainText(buf: Buffer): boolean {
  for (let i = 0; i < buf.length; i++) {
    const byte = buf[i];
    if (byte === 0) return false;
    // Reject ASCII control chars except tab (9), LF (10), CR (13)
    if (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13) {
      return false;
    }
  }
  return true;
}

/**
 * Verifies uploaded file magic bytes against its extension to prevent MIME spoofing.
 */
export async function verifyUploadedDocument(
  filePath: string,
  ext: string
): Promise<boolean> {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const stat = await handle.stat();
    if (stat.size === 0) return false;

    const readLen = Math.min(stat.size, 64 * 1024);
    const buf = Buffer.alloc(readLen);
    await handle.read(buf, 0, readLen, 0);

    switch (ext.toLowerCase()) {
      case '.pdf':
        return hasPrefix(buf, PDF_MAGIC);
      case '.doc':
        return hasPrefix(buf, DOC_MAGIC);
      case '.docx':
        return (
          hasPrefix(buf, ZIP_MAGIC) &&
          (buf.includes('word/') || buf.includes('[Content_Types].xml'))
        );
      case '.txt':
        return isPlainText(buf);
      default:
        return false;
    }
  } finally {
    await handle.close();
  }
}
