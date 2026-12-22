import React, { useState, useRef } from 'react';
import { FileHashDetail, HashComparisonResult } from '../types';
import { computeFileHashes, compareFileHashes } from '../services/hashService';
import {
  Upload,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  ArrowRight,
  FileCode,
  Sparkles,
  Info,
  RefreshCw,
} from 'lucide-react';

interface FileHashCheckerProps {
  onLoadIntoSvgValidator: (svgContent: string) => void;
}

export const FileHashChecker: React.FC<FileHashCheckerProps> = ({ onLoadIntoSvgValidator }) => {
  const [file1, setFile1] = useState<FileHashDetail | null>(null);
  const [file2, setFile2] = useState<FileHashDetail | null>(null);
  const [comparison, setComparison] = useState<HashComparisonResult | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);

  const handleFileProcess = async (file: File, fileIndex: 1 | 2) => {
    try {
      const details = await computeFileHashes(file);
      if (fileIndex === 1) {
        setFile1(details);
        if (file2) {
          setComparison(compareFileHashes(details, file2));
        }
      } else {
        setFile2(details);
        if (file1) {
          setComparison(compareFileHashes(file1, details));
        }
      }
    } catch (err) {
      console.error('Failed to hash file:', err);
    }
  };

  const loadSamplePair = async (type: 'identical' | 'crlf-mismatch' | 'different') => {
    const baseSvg = `<?xml version="1.0" encoding="utf-8"?>
<svg version="1.2" baseProfile="tiny-ps" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">
  <title>Acme Corp Logo</title>
  <rect width="500" height="500" rx="100" fill="#2563eb"/>
  <circle cx="250" cy="250" r="120" fill="#ffffff"/>
  <path d="M210 180 L310 250 L210 320 Z" fill="#2563eb"/>
</svg>`;

    let svg1Str = baseSvg;
    let svg2Str = baseSvg;

    if (type === 'identical') {
      // Bit-for-bit identical
      svg1Str = baseSvg;
      svg2Str = baseSvg;
    } else if (type === 'crlf-mismatch') {
      // File 1 has LF (\n), File 2 has Windows CRLF (\r\n) - Common web server issue!
      svg1Str = baseSvg.replace(/\r\n/g, '\n');
      svg2Str = baseSvg.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n');
    } else {
      // Content differs
      svg1Str = baseSvg;
      svg2Str = baseSvg.replace('#2563eb', '#dc2626');
    }

    const fileA = new File([svg1Str], 'agency_provided_logo.svg', { type: 'image/svg+xml' });
    const fileB = new File([svg2Str], 'customer_hosted_logo.svg', { type: 'image/svg+xml' });

    const detail1 = await computeFileHashes(fileA);
    const detail2 = await computeFileHashes(fileB);

    setFile1(detail1);
    setFile2(detail2);
    setComparison(compareFileHashes(detail1, detail2));
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(id);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Header Info */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-900/80 to-slate-950 p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800/60 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            VMC Cryptographic Integrity Verification
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Dual File Hash & Byte Checker
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
            Compare the SVG file provided to a customer (or submitted to the Certificate Authority) against the SVG file hosted on their web server. Verified Mark Certificates embed the exact SHA-256 hash—any alteration will invalidate your VMC logo in email clients.
          </p>

          {/* Quick Demo Previews */}
          <div className="mt-5 flex flex-wrap items-center gap-2 pt-4 border-t border-slate-800/80 text-xs">
            <span className="text-slate-400 font-medium">Load test scenarios:</span>
            <button
              onClick={() => loadSamplePair('identical')}
              className="px-3 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/50 transition-colors cursor-pointer"
            >
              1. 100% Identical Pair
            </button>
            <button
              onClick={() => loadSamplePair('crlf-mismatch')}
              className="px-3 py-1 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 border border-amber-800/50 transition-colors cursor-pointer"
            >
              2. Line Ending Mismatch (CRLF vs LF)
            </button>
            <button
              onClick={() => loadSamplePair('different')}
              className="px-3 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/50 transition-colors cursor-pointer"
            >
              3. Modified Content Mismatch
            </button>
          </div>
        </div>
      </div>

      {/* Upload Dropzones */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* File 1: Provided / Reference SVG */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
                File 1 (Reference / Provided SVG)
              </span>
              {file1 && (
                <span className="text-[11px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded font-mono">
                  {file1.fileSizeFormatted}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Original SVG file created by design agency or submitted for VMC issuance.
            </p>

            <input
              ref={fileInputRef1}
              type="file"
              accept=".svg,image/svg+xml,*/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileProcess(e.target.files[0], 1);
                }
              }}
            />

            <div
              onClick={() => fileInputRef1.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileProcess(e.dataTransfer.files[0], 1);
                }
              }}
              className="border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-950/40 hover:bg-blue-950/10 group"
            >
              <Upload className="w-8 h-8 text-slate-400 group-hover:text-blue-400 mx-auto mb-2 transition-colors" />
              <p className="text-xs font-semibold text-slate-200">
                Click or drop File 1 here
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                SVG files, XML, or binary assets
              </p>
            </div>
          </div>

          {file1 && (
            <div className="mt-5 pt-4 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200 truncate max-w-[200px]">
                  {file1.fileName}
                </span>
                {file1.isSvg && file1.rawContent && (
                  <button
                    onClick={() => onLoadIntoSvgValidator(file1.rawContent!)}
                    className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Validate in SVG Tool</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Hashes */}
              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="p-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="truncate mr-2">
                    <span className="text-slate-500 mr-2">SHA-256:</span>
                    <span className="text-slate-300 break-all">{file1.sha256}</span>
                  </div>
                  <button
                    onClick={() => handleCopy(file1.sha256, 'f1-sha256')}
                    className="text-slate-400 hover:text-slate-200 shrink-0"
                  >
                    {copiedHash === 'f1-sha256' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
                    <span className="text-slate-500 block">Line Ending:</span>
                    <span className="text-slate-200 font-sans">{file1.lineEnding}</span>
                  </div>
                  <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
                    <span className="text-slate-500 block">UTF-8 BOM:</span>
                    <span className="text-slate-200 font-sans">{file1.hasBOM ? 'Present (\uFEFF)' : 'None'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* File 2: Customer Hosted / Downloaded SVG */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                File 2 (Customer Hosted / Downloaded SVG)
              </span>
              {file2 && (
                <span className="text-[11px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded font-mono">
                  {file2.fileSizeFormatted}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mb-4">
              The SVG file currently hosted on customer's web server (via curl or download).
            </p>

            <input
              ref={fileInputRef2}
              type="file"
              accept=".svg,image/svg+xml,*/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileProcess(e.target.files[0], 2);
                }
              }}
            />

            <div
              onClick={() => fileInputRef2.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileProcess(e.dataTransfer.files[0], 2);
                }
              }}
              className="border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-950/40 hover:bg-indigo-950/10 group"
            >
              <Upload className="w-8 h-8 text-slate-400 group-hover:text-indigo-400 mx-auto mb-2 transition-colors" />
              <p className="text-xs font-semibold text-slate-200">
                Click or drop File 2 here
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                SVG files, XML, or binary assets
              </p>
            </div>
          </div>

          {file2 && (
            <div className="mt-5 pt-4 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200 truncate max-w-[200px]">
                  {file2.fileName}
                </span>
                {file2.isSvg && file2.rawContent && (
                  <button
                    onClick={() => onLoadIntoSvgValidator(file2.rawContent!)}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Validate in SVG Tool</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Hashes */}
              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="p-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="truncate mr-2">
                    <span className="text-slate-500 mr-2">SHA-256:</span>
                    <span className="text-slate-300 break-all">{file2.sha256}</span>
                  </div>
                  <button
                    onClick={() => handleCopy(file2.sha256, 'f2-sha256')}
                    className="text-slate-400 hover:text-slate-200 shrink-0"
                  >
                    {copiedHash === 'f2-sha256' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
                    <span className="text-slate-500 block">Line Ending:</span>
                    <span className="text-slate-200 font-sans">{file2.lineEnding}</span>
                  </div>
                  <div className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
                    <span className="text-slate-500 block">UTF-8 BOM:</span>
                    <span className="text-slate-200 font-sans">{file2.hasBOM ? 'Present (\uFEFF)' : 'None'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Comparison Assessment Result */}
      {comparison && (
        <div className="space-y-6">
          <div
            className={`p-6 sm:p-7 rounded-3xl border shadow-xl ${
              comparison.vmcImpactAssessment.status === 'safe'
                ? 'bg-gradient-to-br from-emerald-950/70 via-slate-900 to-slate-950 border-emerald-800/60'
                : comparison.vmcImpactAssessment.status === 'formatting-warning'
                ? 'bg-gradient-to-br from-amber-950/70 via-slate-900 to-slate-950 border-amber-800/60'
                : 'bg-gradient-to-br from-red-950/70 via-slate-900 to-slate-950 border-red-800/60'
            }`}
          >
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                  comparison.vmcImpactAssessment.status === 'safe'
                    ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                    : comparison.vmcImpactAssessment.status === 'formatting-warning'
                    ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40'
                    : 'bg-red-600/20 text-red-400 border border-red-500/40'
                }`}
              >
                {comparison.vmcImpactAssessment.status === 'safe' ? (
                  <CheckCircle2 className="w-7 h-7" />
                ) : comparison.vmcImpactAssessment.status === 'formatting-warning' ? (
                  <AlertTriangle className="w-7 h-7" />
                ) : (
                  <XCircle className="w-7 h-7" />
                )}
              </div>

              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg sm:text-xl font-bold text-white">
                    {comparison.vmcImpactAssessment.title}
                  </h3>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                      comparison.identicalSha256
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                        : 'bg-red-950 text-red-300 border-red-800'
                    }`}
                  >
                    {comparison.identicalSha256 ? 'SHA-256 MATCH' : 'SHA-256 MISMATCH'}
                  </span>
                </div>

                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  {comparison.vmcImpactAssessment.description}
                </p>

                {comparison.vmcImpactAssessment.resolution && (
                  <div className="mt-4 p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs sm:text-sm text-slate-200">
                    <span className="font-bold text-amber-400 block mb-1">
                      Recommended Resolution:
                    </span>
                    <p className="leading-relaxed text-slate-300">
                      {comparison.vmcImpactAssessment.resolution}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Detailed Differences Table */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-lg">
            <div className="px-5 py-4 bg-slate-800/60 border-b border-slate-800 flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCode className="w-4 h-4 text-blue-400" />
                Cryptographic & Structural Comparison
              </h4>
              <span className="text-xs text-slate-400">
                {comparison.differences.length === 0
                  ? 'All parameters match'
                  : `${comparison.differences.length} difference(s) detected`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-3 font-semibold">Attribute</th>
                    <th className="p-3 font-semibold text-blue-400">File 1 (Reference)</th>
                    <th className="p-3 font-semibold text-indigo-400">File 2 (Hosted)</th>
                    <th className="p-3 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-300 font-mono">
                  <tr>
                    <td className="p-3 font-sans font-medium text-slate-400">SHA-256 Hash (VMC)</td>
                    <td className="p-3 break-all">{file1?.sha256}</td>
                    <td className="p-3 break-all">{file2?.sha256}</td>
                    <td className="p-3 text-center">
                      {file1?.sha256 === file2?.sha256 ? (
                        <span className="text-emerald-400 font-sans font-bold">MATCH</span>
                      ) : (
                        <span className="text-red-400 font-sans font-bold">MISMATCH</span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="p-3 font-sans font-medium text-slate-400">Exact File Size</td>
                    <td className="p-3">{file1?.fileSize} bytes ({file1?.fileSizeFormatted})</td>
                    <td className="p-3">{file2?.fileSize} bytes ({file2?.fileSizeFormatted})</td>
                    <td className="p-3 text-center">
                      {file1?.fileSize === file2?.fileSize ? (
                        <span className="text-emerald-400 font-sans font-bold">MATCH</span>
                      ) : (
                        <span className="text-red-400 font-sans font-bold">
                          {Math.abs((file1?.fileSize || 0) - (file2?.fileSize || 0))}B DIFF
                        </span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="p-3 font-sans font-medium text-slate-400">Line Endings</td>
                    <td className="p-3 font-sans">{file1?.lineEnding}</td>
                    <td className="p-3 font-sans">{file2?.lineEnding}</td>
                    <td className="p-3 text-center">
                      {file1?.lineEnding === file2?.lineEnding ? (
                        <span className="text-emerald-400 font-sans font-bold">MATCH</span>
                      ) : (
                        <span className="text-amber-400 font-sans font-bold">DIFFER</span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="p-3 font-sans font-medium text-slate-400">UTF-8 Byte Order Mark</td>
                    <td className="p-3 font-sans">{file1?.hasBOM ? 'Present' : 'None'}</td>
                    <td className="p-3 font-sans">{file2?.hasBOM ? 'Present' : 'None'}</td>
                    <td className="p-3 text-center">
                      {file1?.hasBOM === file2?.hasBOM ? (
                        <span className="text-emerald-400 font-sans font-bold">MATCH</span>
                      ) : (
                        <span className="text-amber-400 font-sans font-bold">DIFFER</span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="p-3 font-sans font-medium text-slate-400">SHA-1 Hash</td>
                    <td className="p-3 break-all">{file1?.sha1}</td>
                    <td className="p-3 break-all">{file2?.sha1}</td>
                    <td className="p-3 text-center">
                      {file1?.sha1 === file2?.sha1 ? (
                        <span className="text-emerald-400 font-sans font-bold">MATCH</span>
                      ) : (
                        <span className="text-red-400 font-sans font-bold">MISMATCH</span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="p-3 font-sans font-medium text-slate-400">MD5 Checksum</td>
                    <td className="p-3 break-all">{file1?.md5}</td>
                    <td className="p-3 break-all">{file2?.md5}</td>
                    <td className="p-3 text-center">
                      {file1?.md5 === file2?.md5 ? (
                        <span className="text-emerald-400 font-sans font-bold">MATCH</span>
                      ) : (
                        <span className="text-red-400 font-sans font-bold">MISMATCH</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Visual Side-by-Side Preview (if both are SVGs) */}
          {file1?.isSvg && file2?.isSvg && file1.rawContent && file2.rawContent && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 shadow-lg">
              <h4 className="text-sm font-bold text-white mb-4">
                Side-by-Side Visual Render Comparison
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-slate-800 rounded-xl p-4 bg-slate-950 flex flex-col items-center">
                  <span className="text-xs font-semibold text-slate-400 mb-2">
                    File 1: {file1.fileName}
                  </span>
                  <div
                    className="w-40 h-40 flex items-center justify-center p-2 rounded-lg bg-slate-900 border border-slate-800"
                    dangerouslySetInnerHTML={{ __html: file1.rawContent }}
                  />
                </div>

                <div className="border border-slate-800 rounded-xl p-4 bg-slate-950 flex flex-col items-center">
                  <span className="text-xs font-semibold text-slate-400 mb-2">
                    File 2: {file2.fileName}
                  </span>
                  <div
                    className="w-40 h-40 flex items-center justify-center p-2 rounded-lg bg-slate-900 border border-slate-800"
                    dangerouslySetInnerHTML={{ __html: file2.rawContent }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
