import React, { useState, useEffect } from 'react';
import { SvgValidationResult } from '../types';
import { validateSvgTinyPs, generateCompliantTinyPsSvg } from '../services/svgValidator';
import { SvgPreview } from './SvgPreview';
import {
  Globe,
  Upload,
  Code,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Sparkles,
  Download,
  Copy,
  Check,
  FileCheck,
  Terminal,
  ExternalLink,
} from 'lucide-react';

interface SvgValidatorProps {
  initialSvgUrl?: string;
  initialSvgContent?: string;
  onClearExternal?: () => void;
}

const SAMPLE_COMPLIANT_SVG = `<?xml version="1.0" encoding="utf-8"?>
<svg version="1.2" baseProfile="tiny-ps" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">
  <title>Acme Corporation</title>
  <rect x="0" y="0" width="500" height="500" rx="100" fill="#2563eb" />
  <circle cx="250" cy="250" r="130" fill="#ffffff" />
  <path d="M250 160 L320 330 L180 330 Z" fill="#2563eb" />
  <circle cx="250" cy="285" r="28" fill="#ffffff" />
</svg>`;

const SAMPLE_NON_COMPLIANT_SVG = `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
  <!-- Missing XML Declaration -->
  <!-- Prohibited DOCTYPE present -->
  <!-- Non-square viewBox (600x400) -->
  <!-- Missing <title> tag -->
  <style>
    .brand-bg { fill: #dc2626; }
    .brand-text { font-family: 'Helvetica', sans-serif; }
  </style>
  <rect width="600" height="400" class="brand-bg" />
  <text x="300" y="220" text-anchor="middle" fill="#ffffff" font-size="40" class="brand-text">UNCOMPLIANT</text>
  <!-- Prohibited script -->
  <script>console.log('insecure');</script>
</svg>`;

export const SvgValidator: React.FC<SvgValidatorProps> = ({
  initialSvgUrl,
  initialSvgContent,
  onClearExternal,
}) => {
  const [inputMode, setInputMode] = useState<'url' | 'upload' | 'code'>('url');
  const [url, setUrl] = useState(initialSvgUrl || 'https://www.gstatic.com/images/branding/googlelogo/svg/googlelogo_clr_74x24px.svg');
  const [svgContent, setSvgContent] = useState<string>(initialSvgContent || SAMPLE_COMPLIANT_SVG);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validation, setValidation] = useState<SvgValidationResult | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const initializedRef = React.useRef(false);

  // Initial mount setup & transition from external tools (Domain Inspector / Hash Checker)
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      if (initialSvgContent) {
        setSvgContent(initialSvgContent);
        setInputMode('code');
        setValidation(validateSvgTinyPs(initialSvgContent));
        onClearExternal?.();
      } else if (initialSvgUrl) {
        setUrl(initialSvgUrl);
        setInputMode('url');
        fetchRemoteSvg(initialSvgUrl);
        onClearExternal?.();
      } else {
        setValidation(validateSvgTinyPs(SAMPLE_COMPLIANT_SVG));
      }
      return;
    }

    // Subsequent updates triggered by external actions (e.g. clicking "Inspect hosted Logo in SVG Validator")
    if (initialSvgContent) {
      setSvgContent(initialSvgContent);
      setInputMode('code');
      setValidation(validateSvgTinyPs(initialSvgContent));
      onClearExternal?.();
    } else if (initialSvgUrl) {
      setUrl(initialSvgUrl);
      setInputMode('url');
      fetchRemoteSvg(initialSvgUrl);
      onClearExternal?.();
    }
  }, [initialSvgContent, initialSvgUrl]);

  const fetchRemoteSvg = async (targetUrl: string) => {
    const fetchTarget = (targetUrl || url).trim();
    if (!fetchTarget) {
      setError('Please provide a valid HTTPS URL to an SVG file.');
      return;
    }

    if (!fetchTarget.startsWith('https://')) {
      setError('BIMI requires the hosted SVG URL to use secure HTTPS (http:// is prohibited).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/fetch-svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: fetchTarget }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status} error fetching SVG`);
      }

      setSvgContent(data.content);
      setValidation(validateSvgTinyPs(data.content));
    } catch (err: any) {
      console.error('Failed to fetch remote SVG:', err);
      setError(err.message || 'Failed to fetch the remote SVG file.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        setSvgContent(text);
        setValidation(validateSvgTinyPs(text));
        setError(null);
      }
    };
    reader.onerror = () => {
      setError('Failed to read uploaded SVG file.');
    };
    reader.readAsText(file);
  };

  const handleCodeChange = (newCode: string) => {
    setSvgContent(newCode);
    setValidation(validateSvgTinyPs(newCode));
  };

  const handleDownloadCompliantTemplate = () => {
    const template = generateCompliantTinyPsSvg('My Company Brand');
    const blob = new Blob([template], { type: 'image/svg+xml;charset=utf-8' });
    const dlUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = dlUrl;
    link.download = 'bimi-tiny-ps-compliant-logo.svg';
    link.click();
    URL.revokeObjectURL(dlUrl);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(svgContent);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const filteredChecks = validation?.checks.filter((check) => {
    if (filterCategory === 'all') return true;
    if (filterCategory === 'failed') return check.status === 'fail';
    if (filterCategory === 'passed') return check.status === 'pass';
    if (filterCategory === 'security') return check.category === 'security';
    return check.category === filterCategory;
  });

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-900/80 to-slate-950 p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800/60 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Strict SVG Tiny Portable/Secure (SVG-P/S) & BIMI Spec
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            SVG Tiny P/S Validator & Visual Previewer
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
            Ensure your vector logo satisfies all strict SVG Tiny 1.2 Portable/Secure standards. Any deviation—such as forbidden DOCTYPEs, embedded &lt;style&gt; tags, non-square viewBox, or &lt;script&gt; tags—is flagged in red with step-by-step guidance.
          </p>

          {/* Quick preset switches */}
          <div className="mt-5 flex flex-wrap items-center gap-2 pt-4 border-t border-slate-800/80 text-xs">
            <span className="text-slate-400 font-medium">Load sample SVGs:</span>
            <button
              onClick={() => {
                setSvgContent(SAMPLE_COMPLIANT_SVG);
                setInputMode('code');
                setValidation(validateSvgTinyPs(SAMPLE_COMPLIANT_SVG));
              }}
              className="px-3 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/50 transition-colors cursor-pointer"
            >
              Compliant SVG Tiny P/S (100% Pass)
            </button>
            <button
              onClick={() => {
                setSvgContent(SAMPLE_NON_COMPLIANT_SVG);
                setInputMode('code');
                setValidation(validateSvgTinyPs(SAMPLE_NON_COMPLIANT_SVG));
              }}
              className="px-3 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/50 transition-colors cursor-pointer"
            >
              Non-Compliant Web SVG (Flags Red)
            </button>
            <button
              onClick={handleDownloadCompliantTemplate}
              className="px-3 py-1 rounded-lg bg-blue-950/60 hover:bg-blue-900/60 text-blue-300 border border-blue-800/50 transition-colors flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Compliant SVG Template</span>
            </button>
          </div>
        </div>
      </div>

      {/* Input Selector Tabs */}
      <div className="bg-slate-900/70 p-6 rounded-3xl border border-slate-800 shadow-xl space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-4">
          <button
            onClick={() => setInputMode('url')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              inputMode === 'url'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>Secured Hosted URL (HTTPS)</span>
          </button>

          <button
            onClick={() => setInputMode('upload')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              inputMode === 'upload'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload SVG File</span>
          </button>

          <button
            onClick={() => setInputMode('code')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              inputMode === 'code'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Code className="w-4 h-4" />
            <span>Raw SVG Code Editor</span>
          </button>
        </div>

        {/* Input Mode 1: Remote Hosted URL */}
        {inputMode === 'url' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchRemoteSvg(url);
            }}
            className="space-y-3"
          >
            <label className="text-xs font-semibold text-slate-300 block">
              Enter Publicly Hosted SVG URL (Must use HTTPS):
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/bimi/logo.svg"
                className="flex-1 px-4 py-3 bg-slate-950 text-white rounded-xl border border-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm placeholder-slate-500 font-mono transition-all"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-600/25 transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Fetching SVG...</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4" />
                    <span>Fetch & Inspect</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Note: This URL should match the <code className="text-blue-400">l=</code> tag published in your BIMI DNS TXT record.
            </p>
          </form>
        )}

        {/* Input Mode 2: File Upload */}
        {inputMode === 'upload' && (
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-300 block">
              Upload local SVG file to inspect:
            </label>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileUpload(e.dataTransfer.files[0]);
                }
              }}
              className="border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-slate-950/40 hover:bg-blue-950/10 group"
              onClick={() => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.svg,image/svg+xml';
                input.onchange = (e: any) => {
                  if (e.target?.files?.[0]) {
                    handleFileUpload(e.target.files[0]);
                  }
                };
                input.click();
              }}
            >
              <Upload className="w-10 h-10 text-slate-400 group-hover:text-blue-400 mx-auto mb-2 transition-colors" />
              <p className="text-sm font-semibold text-slate-200">
                Click or drag & drop SVG file here
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supports all SVG file variants (SVG 1.1, SVG Tiny, Adobe Illustrator / Inkscape exports)
              </p>
            </div>
          </div>
        )}

        {/* Input Mode 3: Code Editor */}
        {inputMode === 'code' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                SVG Source Code (Live Validation):
              </label>
              <button
                onClick={handleCopyCode}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <textarea
              rows={8}
              value={svgContent}
              onChange={(e) => handleCodeChange(e.target.value)}
              className="w-full p-4 bg-slate-950 text-blue-300 font-mono text-xs rounded-xl border border-slate-800 focus:border-blue-500 focus:outline-none"
              placeholder="<?xml version='1.0' encoding='utf-8'?>..."
            />
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-red-200 text-sm flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Validation Results & Live Preview */}
      {validation && (
        <div className="space-y-8">
          {/* Executive Status Banner */}
          <div
            className={`p-6 sm:p-7 rounded-3xl border shadow-xl ${
              validation.isValidTinyPs
                ? 'bg-gradient-to-br from-emerald-950/70 via-slate-900 to-slate-950 border-emerald-800/60'
                : 'bg-gradient-to-br from-red-950/70 via-slate-900 to-slate-950 border-red-800/60'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                    validation.isValidTinyPs
                      ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-red-600/20 text-red-400 border border-red-500/40'
                  }`}
                >
                  {validation.isValidTinyPs ? (
                    <CheckCircle2 className="w-8 h-8" />
                  ) : (
                    <XCircle className="w-8 h-8" />
                  )}
                </div>

                <div>
                  <h3 className="text-xl sm:text-2xl font-bold text-white">
                    {validation.isValidTinyPs
                      ? 'SVG Tiny P/S Compliant (BIMI Approved)'
                      : 'SVG Tiny P/S NON-COMPLIANT (Disqualified)'}
                  </h3>
                  <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                    {validation.isValidTinyPs
                      ? 'This SVG conforms to the strict SVG Tiny 1.2 Portable/Secure standard and BIMI requirements. It is ready for VMC submission and email client rendering.'
                      : `Found ${validation.summary.failed} compliance error(s) flagged in red below. Email clients and Certificate Authorities (DigiCert / Entrust) will reject this SVG until resolved.`}
                  </p>
                </div>
              </div>

              {/* Stats badges */}
              <div className="flex items-center gap-3 bg-slate-950/80 p-3.5 rounded-2xl border border-slate-800 shrink-0">
                <div className="text-center px-2">
                  <div className="text-xl sm:text-2xl font-bold text-emerald-400">
                    {validation.summary.passed}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Passed</div>
                </div>
                <div className="h-8 w-[1px] bg-slate-800" />
                <div className="text-center px-2">
                  <div className="text-xl sm:text-2xl font-bold text-red-400">
                    {validation.summary.failed}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Failed</div>
                </div>
                <div className="h-8 w-[1px] bg-slate-800" />
                <div className="text-center px-2">
                  <div className="text-xl sm:text-2xl font-bold text-amber-400">
                    {validation.summary.warnings}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Warnings</div>
                </div>
              </div>
            </div>
          </div>

          {/* Grid: Preview & Rules Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Visual SVG Preview (5 Cols) */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Interactive Visual Display
              </h3>
              <SvgPreview
                svgSource={validation.svgSource}
                isSquare={validation.metadata.isSquare}
                viewBox={validation.metadata.viewBox}
                title={validation.metadata.title}
              />

              {/* Technical Metadata summary */}
              <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2 text-xs">
                <h4 className="font-bold text-slate-200">SVG Structure Metadata</h4>
                <div className="grid grid-cols-2 gap-2 text-slate-400 pt-1">
                  <div>
                    <span className="text-slate-500 block">File Size:</span>
                    <span className="text-white font-mono">{validation.metadata.sizeFormatted}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Aspect Ratio:</span>
                    <span className={`font-mono ${validation.metadata.isSquare ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}`}>
                      {validation.metadata.aspectRatio}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">SVG Version:</span>
                    <span className="text-white font-mono">{validation.metadata.version || 'missing'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">baseProfile:</span>
                    <span className="text-white font-mono">{validation.metadata.baseProfile || 'missing'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Strict Rules Checklist (7 Cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Detailed Compliance Audit ({validation.checks.length} Checks)
                </h3>

                {/* Filters */}
                <div className="flex items-center bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
                  <button
                    onClick={() => setFilterCategory('all')}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      filterCategory === 'all' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setFilterCategory('failed')}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      filterCategory === 'failed' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Errors ({validation.summary.failed})
                  </button>
                  <button
                    onClick={() => setFilterCategory('passed')}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      filterCategory === 'passed' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Passed ({validation.summary.passed})
                  </button>
                  <button
                    onClick={() => setFilterCategory('security')}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      filterCategory === 'security' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Security
                  </button>
                </div>
              </div>

              {/* List of rule checks */}
              <div className="space-y-3">
                {filteredChecks?.map((check) => (
                  <div
                    key={check.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      check.status === 'fail'
                        ? 'bg-red-950/30 border-red-800/70 shadow-sm shadow-red-950/20'
                        : check.status === 'warning'
                        ? 'bg-amber-950/30 border-amber-800/60 shadow-sm shadow-amber-950/20'
                        : 'bg-slate-900/50 border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 shrink-0">
                        {check.status === 'pass' && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        )}
                        {check.status === 'fail' && (
                          <XCircle className="w-5 h-5 text-red-400" />
                        )}
                        {check.status === 'warning' && (
                          <AlertTriangle className="w-5 h-5 text-amber-400" />
                        )}
                      </div>

                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-white flex items-center gap-2">
                            <span>{check.title}</span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                check.status === 'pass'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                                  : check.status === 'fail'
                                  ? 'bg-red-950 text-red-300 border border-red-800/60'
                                  : 'bg-amber-950 text-amber-300 border border-amber-800/60'
                              }`}
                            >
                              {check.status === 'pass' ? 'PASS' : check.status === 'fail' ? 'FAIL (RED FLAG)' : 'WARNING'}
                            </span>
                          </h4>
                          <span className="text-[11px] text-slate-500 uppercase tracking-wider">
                            {check.category}
                          </span>
                        </div>

                        <p
                          className={`text-xs sm:text-sm leading-relaxed ${
                            check.status === 'fail'
                              ? 'text-red-200 font-medium'
                              : check.status === 'warning'
                              ? 'text-amber-200'
                              : 'text-slate-300'
                          }`}
                        >
                          {check.message}
                        </p>

                        {check.details && (
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {check.details}
                          </p>
                        )}

                        {check.lineSnippet && (
                          <div className="mt-2 p-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] text-blue-300 break-all">
                            {check.lineSnippet}
                          </div>
                        )}

                        {/* Step by step fix recommendation */}
                        {check.fixGuide && (
                          <div className="mt-2.5 p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-slate-200 flex items-start gap-2">
                            <Terminal className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold text-blue-300 block mb-0.5">
                                Step-by-Step Fix:
                              </span>
                              <span className="text-slate-300">{check.fixGuide}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
