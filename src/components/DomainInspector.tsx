import React, { useState } from 'react';
import { DomainInspectionResult } from '../types';
import { inspectDomain } from '../services/dnsService';
import { RecordCard } from './RecordCard';
import {
  Search,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  HelpCircle,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Award,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

interface DomainInspectorProps {
  onInspectSvgUrl: (url: string) => void;
}

const PRESET_DOMAINS = [
  { name: 'cnn.com', label: 'CNN (BIMI & VMC Live)', selector: 'default' },
  { name: 'bankofamerica.com', label: 'Bank of America (VMC Live)', selector: 'default' },
  { name: 'vodafoneidea.com', label: 'Vodafone Idea (Missing Locality L)', selector: 'default' },
  { name: 'ebay.com', label: 'eBay (BIMI Live)', selector: 'default' },
  { name: 'google.com', label: 'Google (DMARC Enforced)', selector: '20230601' },
];

export const DomainInspector: React.FC<DomainInspectorProps> = ({ onInspectSvgUrl }) => {
  const [domain, setDomain] = useState('cnn.com');
  const [dkimSelector, setDkimSelector] = useState('');
  const [showAdvancedDkim, setShowAdvancedDkim] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DomainInspectionResult | null>(null);

  const handleInspect = async (targetDomain?: string, selector?: string) => {
    const queryDomain = (targetDomain || domain).trim().toLowerCase();
    if (!queryDomain) {
      setError('Please enter a valid domain name.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await inspectDomain(queryDomain, selector !== undefined ? selector : dkimSelector);
      setResult(data);
    } catch (err: any) {
      console.error('Inspection failed:', err);
      setError(err.message || 'Failed to inspect domain. Please verify network connectivity.');
    } finally {
      setLoading(false);
    }
  };

  const selectPreset = (d: string, sel: string) => {
    setDomain(d);
    setDkimSelector(sel);
    handleInspect(d, sel);
  };

  return (
    <div className="space-y-8">
      {/* Hero & Search Header */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-900/80 to-slate-950 p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-950 text-blue-300 border border-blue-800/60 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            Official BIMI & Verified Mark Certificate Pre-Flight Check
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Inspect Domain for VMC & BIMI Compliance
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
            Verify all four technical prerequisites required for Gmail, Apple Mail, and Yahoo to display your official brand logo and verified blue checkmark.
          </p>
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleInspect();
          }}
          className="mt-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-slate-400" />
              </div>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="Enter domain (e.g. yourcompany.com)"
                className="block w-full pl-10 pr-4 py-3 bg-slate-950 text-white rounded-xl border border-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm placeholder-slate-500 font-medium transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-600/25 transition-all disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Inspecting DNS...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Inspect Domain</span>
                </>
              )}
            </button>
          </div>

          {/* Advanced DKIM Selector Option */}
          <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAdvancedDkim(!showAdvancedDkim)}
                className="text-blue-400 hover:text-blue-300 underline underline-offset-2 flex items-center gap-1 cursor-pointer"
              >
                {showAdvancedDkim ? 'Hide' : 'Configure Custom'} DKIM Selector
              </button>
              <span className="text-slate-600">|</span>
              <span>Default automatically probes common selectors (google, default, k1, s1)</span>
            </div>

            {/* Quick Preset Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500">Try live example:</span>
              {PRESET_DOMAINS.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => selectPreset(item.name, item.selector)}
                  className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>

          {showAdvancedDkim && (
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-300 whitespace-nowrap">
                DKIM Selector:
              </label>
              <input
                type="text"
                value={dkimSelector}
                onChange={(e) => setDkimSelector(e.target.value)}
                placeholder="e.g. default, google, selector1"
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
              <span className="text-[11px] text-slate-400">
                (Queries: {dkimSelector || '<selector>'}._domainkey.{domain || 'domain.com'})
              </span>
            </div>
          )}
        </form>

        {error && (
          <div className="mt-4 p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-red-200 text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          {/* Executive Overview Banner */}
          <div
            className={`p-6 sm:p-7 rounded-3xl border shadow-xl transition-all ${
              result.overallStatus === 'eligible'
                ? 'bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-950 border-emerald-800/60'
                : result.overallStatus === 'partially-ready'
                ? 'bg-gradient-to-br from-amber-950/60 via-slate-900 to-slate-950 border-amber-800/60'
                : 'bg-gradient-to-br from-red-950/60 via-slate-900 to-slate-950 border-red-800/60'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                    result.overallStatus === 'eligible'
                      ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                      : result.overallStatus === 'partially-ready'
                      ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40'
                      : 'bg-red-600/20 text-red-400 border border-red-500/40'
                  }`}
                >
                  {result.overallStatus === 'eligible' ? (
                    <ShieldCheck className="w-8 h-8" />
                  ) : result.overallStatus === 'partially-ready' ? (
                    <AlertCircle className="w-8 h-8" />
                  ) : (
                    <ShieldAlert className="w-8 h-8" />
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl sm:text-2xl font-bold text-white">
                      {result.overallStatus === 'eligible'
                        ? 'VMC Qualified: All 4 Requirements Satisfied'
                        : result.overallStatus === 'partially-ready'
                        ? 'Partially Ready: Action Needed for VMC'
                        : 'Disqualified: Strict BIMI / VMC Requirements Not Met'}
                    </h3>
                  </div>

                  <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                    Domain: <span className="font-semibold text-white">{result.domain}</span>
                    {' • '}
                    {result.overallStatus === 'eligible'
                      ? 'Your domain has properly enforced DMARC, valid SPF, DKIM, and a BIMI record pointing to an SVG logo and VMC certificate.'
                      : result.overallStatus === 'partially-ready'
                      ? 'Some records are present, but configuration adjustments (such as DMARC enforcement policy or VMC certificate PEM) are required.'
                      : 'To qualify for a Verified Mark Certificate and display in Gmail/Apple Mail, your domain must enforce DMARC (quarantine pct=100 or reject) and publish SPF, DKIM, and BIMI.'}
                  </p>
                </div>
              </div>

              {/* Score / Quick Status Gauge */}
              <div className="flex items-center gap-4 bg-slate-950/70 p-4 rounded-2xl border border-slate-800 shrink-0">
                <div className="text-center px-2">
                  <div className="text-2xl sm:text-3xl font-extrabold text-white">
                    {result.overallScore}%
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    VMC Score
                  </div>
                </div>

                <div className="h-10 w-[1px] bg-slate-800" />

                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        result.spf.status === 'pass'
                          ? 'bg-emerald-400'
                          : result.spf.status === 'warning'
                          ? 'bg-amber-400'
                          : 'bg-red-400'
                      }`}
                    />
                    <span className="text-slate-300 font-medium">1. SPF</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        result.dkim.status === 'pass'
                          ? 'bg-emerald-400'
                          : result.dkim.status === 'warning'
                          ? 'bg-amber-400'
                          : 'bg-red-400'
                      }`}
                    />
                    <span className="text-slate-300 font-medium">2. DKIM</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        result.dmarc.status === 'pass'
                          ? 'bg-emerald-400'
                          : result.dmarc.status === 'warning'
                          ? 'bg-amber-400'
                          : 'bg-red-400'
                      }`}
                    />
                    <span className="text-slate-300 font-medium">3. DMARC</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        result.bimi.status === 'pass'
                          ? 'bg-emerald-400'
                          : result.bimi.status === 'warning'
                          ? 'bg-amber-400'
                          : 'bg-red-400'
                      }`}
                    />
                    <span className="text-slate-300 font-medium">4. BIMI</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Requirement 1: SPF */}
          <RecordCard
            title="1. SPF (Sender Policy Framework)"
            subtitle="Authorizes IP addresses and mail servers permitted to send email on behalf of your domain."
            status={result.spf.status}
            rawRecord={result.spf.rawRecord}
            dnsHost={result.domain}
            issues={result.spf.issues}
            recommendations={result.spf.recommendations}
            guides={result.spf.guides}
            criteria={[
              {
                label: 'SPF Record Published',
                passed: result.spf.exists,
                note: result.spf.exists ? 'v=spf1 header detected' : 'Missing',
              },
              {
                label: 'Single Record (No Duplicates)',
                passed: !result.spf.multipleRecordsFound,
                note: result.spf.multipleRecordsFound
                  ? `${result.spf.allRecords.length} records found (RFC PermError)`
                  : 'Exactly 1 record',
              },
              {
                label: 'DNS Lookups <= 10',
                passed: result.spf.lookupCount <= 10,
                note: `Estimated ~${result.spf.lookupCount} lookups (RFC 7208 limit: 10)`,
              },
              {
                label: 'Strict Qualifier (~all or -all)',
                passed: result.spf.qualifier === 'fail' || result.spf.qualifier === 'softfail',
                note: `Terminator: ${result.spf.qualifier === 'fail' ? '-all (Hard Fail)' : result.spf.qualifier === 'softfail' ? '~all (Soft Fail)' : result.spf.qualifier}`,
              },
            ]}
          />

          {/* Requirement 2: DKIM */}
          <RecordCard
            title="2. DKIM (DomainKeys Identified Mail)"
            subtitle="Provides cryptographic signature verification to ensure emails are not altered in transit."
            status={result.dkim.status}
            rawRecord={result.dkim.rawRecord}
            dnsHost={`${result.dkim.selector}._domainkey.${result.domain}`}
            issues={result.dkim.issues}
            recommendations={result.dkim.recommendations}
            guides={result.dkim.guides}
            criteria={[
              {
                label: 'DKIM Record Found',
                passed: result.dkim.exists,
                note: result.dkim.exists ? `Selector: ${result.dkim.selector}` : 'Not found on probed selectors',
              },
              {
                label: 'Public Key Published',
                passed: Boolean(result.dkim.rawRecord?.includes('p=')),
                note: 'p= parameter present',
              },
              {
                label: 'Key Length (2048-bit Recommended)',
                passed: Boolean(result.dkim.keyLengthBits && result.dkim.keyLengthBits >= 2048),
                note: result.dkim.keyLengthBits
                  ? `${result.dkim.keyLengthBits}-bit key`
                  : 'Key length unknown or not standard',
              },
              {
                label: 'Cryptographic Algorithm',
                passed: result.dkim.keyType === 'rsa' || result.dkim.keyType === 'ed25519',
                note: `k=${result.dkim.keyType}`,
              },
            ]}
          />

          {/* Requirement 3: DMARC (Pre-requisite for BIMI) */}
          <RecordCard
            title="3. DMARC Record (Enforcement Required for BIMI)"
            subtitle="Enforces authentication alignment and instructs mailbox providers how to handle unauthenticated mail."
            status={result.dmarc.status}
            rawRecord={result.dmarc.rawRecord}
            dnsHost={`_dmarc.${result.domain}`}
            issues={result.dmarc.issues}
            recommendations={result.dmarc.recommendations}
            guides={result.dmarc.guides}
            criteria={[
              {
                label: 'DMARC Record Published',
                passed: result.dmarc.exists,
                note: result.dmarc.exists ? 'v=DMARC1 detected' : 'Missing',
              },
              {
                label: 'Enforcement Policy (p=quarantine or reject)',
                passed: result.dmarc.policy === 'quarantine' || result.dmarc.policy === 'reject',
                note: `Current policy: p=${result.dmarc.policy} ${result.dmarc.policy === 'none' ? '(Disqualified: p=none does not qualify)' : ''}`,
              },
              {
                label: 'Quarantine Percentage pct=100',
                passed: result.dmarc.policy === 'reject' || (result.dmarc.policy === 'quarantine' && result.dmarc.pct === 100),
                note: `pct=${result.dmarc.pct}% (BIMI requires pct=100)`,
              },
              {
                label: 'Subdomain Policy (sp!=none)',
                passed: result.dmarc.subdomainPolicy !== 'none',
                note: result.dmarc.subdomainPolicy ? `sp=${result.dmarc.subdomainPolicy}` : 'Inherits root policy',
              },
              {
                label: 'Aggregate Reporting (rua)',
                passed: result.dmarc.rua.length > 0,
                note: result.dmarc.rua.length > 0 ? `${result.dmarc.rua.length} recipient(s)` : 'rua tag missing',
              },
            ]}
          />

          {/* Requirement 4: BIMI Record */}
          <RecordCard
            title="4. BIMI Record (Brand Indicators for Message Identification)"
            subtitle="Specifies the location of your SVG Tiny P/S logo and Verified Mark Certificate (VMC) PEM trust chain."
            status={result.bimi.status}
            rawRecord={result.bimi.rawRecord}
            dnsHost={`${result.bimi.selector}._bimi.${result.domain}`}
            issues={result.bimi.issues}
            recommendations={result.bimi.recommendations}
            guides={result.bimi.guides}
            actionButton={
              result.bimi.logoUrl
                ? {
                    label: 'Inspect Hosted Logo in SVG Tiny P/S Validator',
                    onClick: () => {
                      if (result.bimi.logoUrl) {
                        onInspectSvgUrl(result.bimi.logoUrl);
                      }
                    },
                  }
                : undefined
            }
            criteria={[
              {
                label: 'BIMI Record Published',
                passed: result.bimi.exists,
                note: result.bimi.exists ? 'v=BIMI1 found' : 'Missing',
              },
              {
                label: 'SVG Logo Specified (l= tag)',
                passed: Boolean(result.bimi.logoUrl),
                note: result.bimi.logoUrl ? 'l= parameter present' : 'Missing logo URL',
              },
              {
                label: 'Secure Logo URL (HTTPS)',
                passed: result.bimi.isHttpsLogo,
                note: result.bimi.isHttpsLogo ? 'HTTPS verified' : 'Insecure or missing',
              },
              {
                label: 'VMC Certificate PEM Specified (a= tag)',
                passed: result.bimi.vmcStatus === 'vmc-configured',
                note:
                  result.bimi.vmcStatus === 'vmc-configured'
                    ? 'a= HTTPS VMC PEM configured'
                    : result.bimi.vmcStatus === 'self-asserted'
                    ? 'Self-asserted (No VMC - Gmail & Apple Mail require VMC)'
                    : 'Missing',
              },
              {
                label: 'Google Gmail VMC Subject DN (O, L, ST, C)',
                passed: Boolean(result.bimi.vmcSubjectDn?.googleGmailCompliant),
                note: result.bimi.vmcSubjectDn
                  ? result.bimi.vmcSubjectDn.googleGmailCompliant
                    ? 'All 4 required attributes present (O, L, ST, C)'
                    : `Missing: ${result.bimi.vmcSubjectDn.missingAttributes.join(', ')} (Gmail rejection)`
                  : result.bimi.vmcStatus === 'vmc-configured'
                  ? 'Unable to fetch or parse remote VMC PEM'
                  : 'VMC not configured',
              },
            ]}
          >
            {/* Visual Inspection Panel for VMC Subject DN Google Gmail Compliance */}
            {result.bimi.vmcSubjectDn && (
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <h4 className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                        <span>Verified Mark Certificate (VMC) Subject DN Inspection</span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                            result.bimi.vmcSubjectDn.googleGmailCompliant
                              ? 'bg-blue-950 text-blue-300 border-blue-800/80'
                              : 'bg-red-950 text-red-300 border-red-800/80'
                          }`}
                        >
                          {result.bimi.vmcSubjectDn.googleGmailCompliant
                            ? 'Google Gmail Compliant'
                            : 'Google Gmail Disqualified'}
                        </span>
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Official Google Rule: The VMC Subject DN <strong>must</strong> include Organization (O), Locality (L), State/Province (ST), and Country (C).
                      </p>
                    </div>
                  </div>
                </div>

                {/* 4 Attributes Grid: Display available value or 'None' */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Organization (O) */}
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      result.bimi.vmcSubjectDn.organization.present
                        ? 'bg-slate-900/90 border-slate-700/70 shadow-sm'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono font-bold text-slate-300">
                          O
                        </span>
                        <span className="font-semibold text-slate-200 text-xs">Organization</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          result.bimi.vmcSubjectDn.organization.present
                            ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                            : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                        }`}
                      >
                        {result.bimi.vmcSubjectDn.organization.present ? 'Present' : 'None'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                        Value:
                      </span>
                      <p
                        className={`font-mono text-xs font-bold break-words select-all ${
                          result.bimi.vmcSubjectDn.organization.present ? 'text-white' : 'text-slate-500 italic'
                        }`}
                        title={result.bimi.vmcSubjectDn.organization.value || 'None'}
                      >
                        {result.bimi.vmcSubjectDn.organization.value || 'None'}
                      </p>
                    </div>
                  </div>

                  {/* Locality (L) */}
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      result.bimi.vmcSubjectDn.locality.present
                        ? 'bg-slate-900/90 border-slate-700/70 shadow-sm'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono font-bold text-slate-300">
                          L
                        </span>
                        <span className="font-semibold text-slate-200 text-xs">Locality / City</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          result.bimi.vmcSubjectDn.locality.present
                            ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                            : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                        }`}
                      >
                        {result.bimi.vmcSubjectDn.locality.present ? 'Present' : 'None'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                        Value:
                      </span>
                      <p
                        className={`font-mono text-xs font-bold break-words select-all ${
                          result.bimi.vmcSubjectDn.locality.present ? 'text-white' : 'text-slate-500 italic'
                        }`}
                        title={result.bimi.vmcSubjectDn.locality.value || 'None'}
                      >
                        {result.bimi.vmcSubjectDn.locality.value || 'None'}
                      </p>
                    </div>
                  </div>

                  {/* State / Province (ST) */}
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      result.bimi.vmcSubjectDn.stateOrProvince.present
                        ? 'bg-slate-900/90 border-slate-700/70 shadow-sm'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono font-bold text-slate-300">
                          ST
                        </span>
                        <span className="font-semibold text-slate-200 text-xs">State / Province</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          result.bimi.vmcSubjectDn.stateOrProvince.present
                            ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                            : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                        }`}
                      >
                        {result.bimi.vmcSubjectDn.stateOrProvince.present ? 'Present' : 'None'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                        Value:
                      </span>
                      <p
                        className={`font-mono text-xs font-bold break-words select-all ${
                          result.bimi.vmcSubjectDn.stateOrProvince.present ? 'text-white' : 'text-slate-500 italic'
                        }`}
                        title={result.bimi.vmcSubjectDn.stateOrProvince.value || 'None'}
                      >
                        {result.bimi.vmcSubjectDn.stateOrProvince.value || 'None'}
                      </p>
                    </div>
                  </div>

                  {/* Country (C) */}
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      result.bimi.vmcSubjectDn.country.present
                        ? 'bg-slate-900/90 border-slate-700/70 shadow-sm'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono font-bold text-slate-300">
                          C
                        </span>
                        <span className="font-semibold text-slate-200 text-xs">Country</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          result.bimi.vmcSubjectDn.country.present
                            ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                            : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                        }`}
                      >
                        {result.bimi.vmcSubjectDn.country.present ? 'Present' : 'None'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                        Value:
                      </span>
                      <p
                        className={`font-mono text-xs font-bold break-words select-all ${
                          result.bimi.vmcSubjectDn.country.present ? 'text-white' : 'text-slate-500 italic'
                        }`}
                        title={result.bimi.vmcSubjectDn.country.value || 'None'}
                      >
                        {result.bimi.vmcSubjectDn.country.value || 'None'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Issuer & Raw Subject Info */}
                {(result.bimi.vmcSubjectDn.issuer || result.bimi.vmcSubjectDn.rawSubject) && (
                  <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div>
                        <span className="text-slate-500 font-medium">CA Issuer: </span>
                        <span className="text-slate-300 font-mono">{result.bimi.vmcSubjectDn.issuer || 'N/A'}</span>
                      </div>
                      {result.bimi.vmcSubjectDn.validTo && (
                        <div>
                          <span className="text-slate-500 font-medium">Expiration: </span>
                          <span className="text-slate-300 font-mono">
                            {new Date(result.bimi.vmcSubjectDn.validTo).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </div>
                    {result.bimi.vmcSubjectDn.rawSubject && (
                      <div className="font-mono text-[10px] text-slate-400 bg-slate-950 p-2 rounded border border-slate-800 break-all select-all">
                        <span className="text-slate-500 font-semibold block mb-0.5">X.509 Subject DN:</span>
                        {result.bimi.vmcSubjectDn.rawSubject}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </RecordCard>
        </div>
      )}
    </div>
  );
};
