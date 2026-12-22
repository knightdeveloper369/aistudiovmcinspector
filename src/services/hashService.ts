import { FileHashDetail, HashComparisonResult } from '../types';
import { computeMD5 } from '../utils/md5';

/**
 * Compute SHA-256 and SHA-1 using browser native SubtleCrypto, and MD5 via pure TS
 */
export async function computeFileHashes(file: File): Promise<FileHashDetail> {
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  // SHA-256
  const sha256Buffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const sha256 = bufferToHex(sha256Buffer);

  // SHA-1
  const sha1Buffer = await crypto.subtle.digest('SHA-1', arrayBuffer);
  const sha1 = bufferToHex(sha1Buffer);

  // MD5
  const md5 = computeMD5(bytes);

  // Analyze text characteristics (BOM, line endings)
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const text = decoder.decode(bytes);

  const hasBOM = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  const trailingNewline = text.endsWith('\n') || text.endsWith('\r');

  let lineEnding: FileHashDetail['lineEnding'] = 'Single Line / No Newlines';
  const hasCRLF = text.includes('\r\n');
  const hasLF = /[^\r]\n/.test(text) || text.startsWith('\n');
  const hasCR = /\r[^\n]/.test(text) || text.endsWith('\r');

  if (hasCRLF && !hasLF && !hasCR) {
    lineEnding = 'CRLF (Windows)';
  } else if (!hasCRLF && hasLF && !hasCR) {
    lineEnding = 'LF (Unix)';
  } else if (!hasCRLF && !hasLF && hasCR) {
    lineEnding = 'CR (Classic Mac)';
  } else if ((hasCRLF && hasLF) || (hasCRLF && hasCR) || (hasLF && hasCR)) {
    lineEnding = 'Mixed';
  }

  const isSvg = file.name.toLowerCase().endsWith('.svg') || text.includes('<svg');

  return {
    fileName: file.name,
    fileSize: bytes.length,
    fileSizeFormatted: formatBytes(bytes.length),
    sha256,
    sha1,
    md5,
    lineEnding,
    hasBOM,
    trailingNewline,
    rawContent: text,
    isSvg,
  };
}

/**
 * Compare two files and assess impact on Verified Mark Certificates
 */
export function compareFileHashes(file1: FileHashDetail, file2: FileHashDetail): HashComparisonResult {
  const identicalSha256 = file1.sha256 === file2.sha256;
  const identicalBytes = file1.fileSize === file2.fileSize && identicalSha256;
  const differences: string[] = [];

  if (!identicalSha256) {
    differences.push(`SHA-256 hash mismatch: File 1 starts with "${file1.sha256.slice(0, 10)}..." vs File 2 starts with "${file2.sha256.slice(0, 10)}...".`);
  }

  if (file1.fileSize !== file2.fileSize) {
    differences.push(
      `File size difference: File 1 is ${file1.fileSize} bytes (${file1.fileSizeFormatted}) vs File 2 is ${file2.fileSize} bytes (${file2.fileSizeFormatted}) [Difference: ${Math.abs(file1.fileSize - file2.fileSize)} bytes].`
    );
  }

  if (file1.lineEnding !== file2.lineEnding) {
    differences.push(`Line endings differ: File 1 uses "${file1.lineEnding}" vs File 2 uses "${file2.lineEnding}".`);
  }

  if (file1.hasBOM !== file2.hasBOM) {
    differences.push(`UTF-8 BOM mismatch: File 1 ${file1.hasBOM ? 'has' : 'does not have'} a Byte Order Mark, whereas File 2 ${file2.hasBOM ? 'has' : 'does not have'} one.`);
  }

  if (file1.trailingNewline !== file2.trailingNewline) {
    differences.push(`Trailing newline mismatch: File 1 ${file1.trailingNewline ? 'ends with a newline' : 'has no trailing newline'}, File 2 ${file2.trailingNewline ? 'ends with a newline' : 'has no trailing newline'}.`);
  }

  // Assess impact on VMC certificate
  let vmcImpactAssessment: HashComparisonResult['vmcImpactAssessment'];

  if (identicalBytes) {
    vmcImpactAssessment = {
      status: 'safe',
      title: 'Hashes Match (100% Identical)',
      description: 'Both files are bit-for-bit identical. The SHA-256 hash of the hosted file will perfectly match the hash embedded in your Verified Mark Certificate (VMC). BIMI logo validation will succeed.',
    };
  } else {
    // Check if the only difference might be line endings or BOM
    const normalizedText1 = (file1.rawContent || '').replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').trim();
    const normalizedText2 = (file2.rawContent || '').replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').trim();

    if (normalizedText1 === normalizedText2) {
      vmcImpactAssessment = {
        status: 'formatting-warning',
        title: 'CRITICAL VMC WARNING: Content is Visually Identical, but Hashes Differ!',
        description: 'The visual vector content is identical, but file encoding, line endings (CRLF vs LF), or trailing whitespace caused a SHA-256 hash mismatch. VMC certificate authorities embed the exact raw byte hash—meaning Gmail and Apple Mail WILL REJECT this hosted SVG because the hash does not match the certificate!',
        resolution: 'Ensure your web server (Nginx/Apache/Cloudflare) or deployment pipeline (Git checkout, FTP, S3) does not automatically convert Unix LF line endings to Windows CRLF or inject a UTF-8 BOM. Upload the exact binary file untouched.',
      };
    } else {
      vmcImpactAssessment = {
        status: 'critical-mismatch',
        title: 'CRITICAL VMC ERROR: Hash Mismatch (Files Differ)',
        description: 'The files have different cryptographic hashes and differing content. If this hosted file is referenced in your BIMI DNS record (l= tag), mailbox providers (Google, Apple, Yahoo) will verify the SVG against the hash in your VMC certificate, find that it does not match, and REFUSE to show your logo!',
        resolution: 'Download the exact SVG file that was originally submitted to DigiCert or Entrust during your VMC certificate issuance, or replace the hosted file with the exact original.',
      };
    }
  }

  return {
    identicalBytes,
    identicalSha256,
    file1,
    file2,
    differences,
    vmcImpactAssessment,
  };
}

function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
