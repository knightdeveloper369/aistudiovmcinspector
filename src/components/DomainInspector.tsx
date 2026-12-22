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
  Check,
  X,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

interface DomainInspectorProps {
  onInspectSvgUrl: (url: string) => void;
}

const PRESET_DOMAINS = [
  { name: 'cnn.com', label: 'CNN (BIMI & VMC Live)', selector: '' },
  { name: 'ebay.com', label: 'eBay (BIMI Live)', selector: '' },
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
                        ? 'Partially Ready: Warnings or Action Needed'
                        : 'Disqualified: Strict BIMI / VMC Requirements Not Met'}
                    </h3>
                  </div>

                  <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                    Domain: <span className="font-semibold text-white">{result.domain}</span>
                    {' • '}
                    {result.overallStatus === 'eligible'
                      ? 'Your domain has passing SPF, DKIM, enforced DMARC, and a BIMI record pointing to an HTTPS SVG logo and VMC certificate.'
                      : result.overallStatus === 'partially-ready'
                      ? (() => {
                          const warningSections: string[] = [];
                          if (result.spf.status !== 'pass') warningSections.push(`SPF (${result.spf.status.toUpperCase()})`);
                          if (result.dkim.status !== 'pass') {
                            warningSections.push(
                              result.dkim.exists
                                ? `DKIM (${result.dkim.status.toUpperCase()})`
                                : 'DKIM (not found on probed selectors — specify custom selector if used)'
                            );
                          }
                          if (result.dmarc.status !== 'pass') warningSections.push(`DMARC (${result.dmarc.status.toUpperCase()})`);
                          if (result.bimi.status !== 'pass') warningSections.push(`BIMI (${result.bimi.status.toUpperCase()})`);
                          return `Attention needed for: ${warningSections.join(', ')}.`;
                        })()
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
                passed: Boolean(result.dkim.exists && result.dkim.rawRecord?.includes('p=')),
                note: !result.dkim.exists
                  ? 'Not checked (no DKIM record found)'
                  : result.dkim.rawRecord?.includes('p=')
                  ? 'p= parameter present'
                  : 'p= parameter missing or empty',
              },
              {
                label: 'Key Length (1024-bit+ Accepted)',
                passed:
                  result.dkim.exists &&
                  (result.dkim.keyType === 'ed25519' ||
                    Boolean(result.dkim.keyLengthBits && result.dkim.keyLengthBits >= 1024)),
                note: !result.dkim.exists
                  ? 'Not checked (no DKIM record found)'
                  : result.dkim.keyType === 'ed25519'
                  ? 'Ed25519 key'
                  : result.dkim.keyLengthBits
                  ? `${result.dkim.keyLengthBits}-bit key (1024-bit accepted; 2048-bit optional)`
                  : 'Key length unknown',
              },
              {
                label: 'Cryptographic Algorithm',
                passed: result.dkim.exists && (result.dkim.keyType === 'rsa' || result.dkim.keyType === 'ed25519'),
                note: result.dkim.exists ? `k=${result.dkim.keyType}` : 'Not checked',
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
            ]}
          >
            {/* Gmail Checklist Group: Subject DN Inspection + Mark Type Check */}
            {result.bimi.vmcSubjectDn && (
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/90 border border-slate-700/80 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-blue-400 shrink-0" />
                    <h4 className="text-sm sm:text-base font-bold uppercase tracking-wider text-white">
                      Gmail Checklist
                    </h4>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                    Advisory
                  </span>
                </div>

                {/* Subsection 1: Verified Mark Certificate (VMC) Subject DN Inspection */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                  <div>
                    <h5 className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                      <span>Verified Mark Certificate (VMC) Subject DN Inspection</span>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          result.bimi.vmcSubjectDn.allRequiredPresent
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-800/80'
                            : 'bg-amber-950 text-amber-300 border-amber-800/80'
                        }`}
                      >
                        {result.bimi.vmcSubjectDn.allRequiredPresent
                          ? 'Gmail-Preferred O/L/ST/C Present'
                          : 'Advisory: O/L/ST/C Incomplete'}
                      </span>
                    </h5>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Possible checklist (preferred by Gmail — advised by a Gmail SME, no official Google doc published): include Organization (O), Locality (L), State/Province (ST), and Country (C).
                    </p>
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

                {/* Subsection 2: Mark Type Check (OID 1.3.6.1.4.1.53087.1.13) */}
                {(() => {
                  const oid = result.bimi.vmcSubjectDn.markTypeOid || '1.3.6.1.4.1.53087.1.13';
                  const markType = result.bimi.vmcSubjectDn.markType || 'None';
                  const isBlue = Boolean(result.bimi.vmcSubjectDn.blueCheckmarkEligible);
                  return (
                    <div
                      className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                        isBlue
                          ? 'bg-blue-950/30 border-blue-700/60'
                          : 'bg-yellow-950/25 border-yellow-700/50'
                      }`}
                    >
                      <h5 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
                        <span>Mark Type Check</span>
                      </h5>
                      <p
                        className={`font-mono text-xs sm:text-sm font-semibold break-words ${
                          isBlue ? 'text-blue-400' : 'text-yellow-400'
                        }`}
                      >
                        Mark Type Check (OID {oid} = &quot;{markType}&quot;)-{isBlue ? 'Blue Checkmark' : 'No Blue Checkmark'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Gmail displays the blue checkmark for <strong>Registered Mark</strong> or <strong>Government Mark</strong>. <strong>Prior Use Mark</strong> and <strong>Modified Registered Mark</strong> do not display a blue checkmark.
                      </p>
                    </div>
                  );
                })()}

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

      {/* VMC & BIMI Compliance Standards Quick Reference (Domain Inspector Page Only) */}
      <section className="mt-12 pt-10 border-t border-slate-800/80">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h3 className="text-xl sm:text-2xl font-bold text-white">
            VMC & BIMI Compliance Standards Quick Reference
          </h3>
          <p className="text-sm text-slate-400 mt-2">
            Verified Mark Certificates (VMC) provide cryptographic proof of trademark ownership for BIMI visual indicators in Gmail, Apple Mail, and Yahoo.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {([
            {
              num: 1,
              title: 'SPF Authentication',
              passed: result ? result.spf.status === 'pass' : null,
              numColor: 'bg-blue-600/20 text-blue-400',
              description: (
                <>
                  Published at apex with &le; 10 DNS lookups and ends in <code className="text-blue-400">~all</code> or <code className="text-blue-400">-all</code>. Multiple records forbidden.
                </>
              ),
            },
            {
              num: 2,
              title: 'DKIM Signatures',
              passed: result ? result.dkim.status === 'pass' : null,
              numColor: 'bg-indigo-600/20 text-indigo-400',
              description: (
                <>
                  Cryptographic digital signature with published <code className="text-indigo-400">p=</code> key. 1024-bit RSA is accepted; 2048-bit RSA or Ed25519 is optional.
                </>
              ),
            },
            {
              num: 3,
              title: 'DMARC Enforcement',
              passed: result ? result.dmarc.exists && result.dmarc.bimiEligible : null,
              numColor: 'bg-emerald-600/20 text-emerald-400',
              description: (
                <>
                  Mandatory policy of <code className="text-emerald-400">p=quarantine</code> (<code className="text-emerald-400">pct=100</code>) or <code className="text-emerald-400">p=reject</code>.
                </>
              ),
            },
            {
              num: 4,
              title: 'BIMI & VMC Record',
              passed: result
                ? result.bimi.exists &&
                  result.bimi.isHttpsLogo &&
                  result.bimi.vmcStatus === 'vmc-configured' &&
                  result.bimi.isHttpsCert
                : null,
              numColor: 'bg-purple-600/20 text-purple-400',
              description: (
                <>
                  TXT record at <code className="text-purple-400">default._bimi.domain</code> pointing to SVG Tiny P/S (<code className="text-purple-400">l=</code>) and VMC PEM (<code className="text-purple-400">a=</code>).
                </>
              ),
            },
          ] as const).map((item) => (
            <div
              key={item.num}
              className={`p-5 rounded-2xl border space-y-2 transition-colors ${
                item.passed === true
                  ? 'bg-emerald-950/20 border-emerald-700/60'
                  : item.passed === false
                  ? 'bg-red-950/20 border-red-800/60'
                  : 'bg-slate-900/40 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                {item.passed === true ? (
                  <div
                    className="w-8 h-8 rounded-lg bg-emerald-600/25 border border-emerald-500/50 text-emerald-400 flex items-center justify-center"
                    title="Passed"
                    aria-label="Passed"
                  >
                    <Check className="w-5 h-5" strokeWidth={3} />
                  </div>
                ) : item.passed === false ? (
                  <div
                    className="w-8 h-8 rounded-lg bg-red-600/25 border border-red-500/50 text-red-400 flex items-center justify-center"
                    title="Failed"
                    aria-label="Failed"
                  >
                    <X className="w-5 h-5" strokeWidth={3} />
                  </div>
                ) : (
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${item.numColor}`}>
                    {item.num}
                  </div>
                )}

                {item.passed === true && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Pass
                  </span>
                )}
                {item.passed === false && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                    Fail
                  </span>
                )}
              </div>
              <h4 className="font-bold text-white text-sm">{item.title}</h4>
              <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
            </div>
          ))}

          {/* Card 5: Gmail Checklist (green tick for O/L/ST/C; blue tick for Registered/Government Mark; NO red cross for Prior Use / Modified Registered Mark) */}
          {(() => {
            const subjectDnPassed = result ? Boolean(result.bimi.vmcSubjectDn?.allRequiredPresent) : null;
            const markTypeRaw = result?.bimi.vmcSubjectDn?.markType ?? null;
            const normalizedMark = (markTypeRaw || '').trim().toLowerCase().replace(/\s+/g, ' ');
            const isPriorOrModified =
              normalizedMark === 'prior use mark' || normalizedMark === 'modified registered mark';
            const blueCheckmarkPassed = result ? Boolean(result.bimi.vmcSubjectDn?.blueCheckmarkEligible) : null;
            const markTypeOid = result?.bimi.vmcSubjectDn?.markTypeOid || '1.3.6.1.4.1.53087.1.13';

            const cardBorder =
              subjectDnPassed === true && blueCheckmarkPassed === true
                ? 'bg-slate-900/60 border-blue-700/60'
                : subjectDnPassed === true && isPriorOrModified
                ? 'bg-slate-900/60 border-yellow-700/50'
                : subjectDnPassed === false && !isPriorOrModified && blueCheckmarkPassed === false
                ? 'bg-red-950/20 border-red-800/60'
                : subjectDnPassed !== null
                ? 'bg-slate-900/50 border-slate-700/70'
                : 'bg-slate-900/40 border-slate-800';

            return (
              <div className={`p-5 rounded-2xl border space-y-3 transition-colors ${cardBorder}`}>
                <div className="flex items-center justify-between">
                  {result === null ? (
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs bg-amber-600/20 text-amber-400">
                      5
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {subjectDnPassed ? (
                        <div
                          className="w-7 h-7 rounded-lg bg-emerald-600/25 border border-emerald-500/50 text-emerald-400 flex items-center justify-center"
                          title="Subject DN O/L/ST/C Passed"
                          aria-label="Subject DN O/L/ST/C Passed"
                        >
                          <Check className="w-4 h-4" strokeWidth={3} />
                        </div>
                      ) : (
                        <div
                          className="w-7 h-7 rounded-lg bg-red-600/25 border border-red-500/50 text-red-400 flex items-center justify-center"
                          title="Subject DN O/L/ST/C Failed"
                          aria-label="Subject DN O/L/ST/C Failed"
                        >
                          <X className="w-4 h-4" strokeWidth={3} />
                        </div>
                      )}
                      {blueCheckmarkPassed ? (
                        <div
                          className="w-7 h-7 rounded-lg bg-blue-600/25 border border-blue-500/60 text-blue-400 flex items-center justify-center"
                          title="Gmail Blue Checkmark Eligible"
                          aria-label="Gmail Blue Checkmark Eligible"
                        >
                          <Check className="w-4 h-4" strokeWidth={3} />
                        </div>
                      ) : !isPriorOrModified ? (
                        <div
                          className="w-7 h-7 rounded-lg bg-red-600/25 border border-red-500/50 text-red-400 flex items-center justify-center"
                          title="Gmail Blue Checkmark Not Eligible"
                          aria-label="Gmail Blue Checkmark Not Eligible"
                        >
                          <X className="w-4 h-4" strokeWidth={3} />
                        </div>
                      ) : null}
                    </div>
                  )}
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Advisory
                  </span>
                </div>

                <div>
                  <h4 className="font-bold text-white text-sm">Gmail Checklist</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    VMC Subject DN &amp; Mark Type
                  </p>
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="flex items-start gap-2">
                    {subjectDnPassed === true ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" strokeWidth={3} />
                    ) : subjectDnPassed === false ? (
                      <X className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" strokeWidth={3} />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                    )}
                    <span className="text-slate-300 leading-snug">
                      Subject DN: <code className="text-emerald-400">O/L/ST/C</code> preferred by Gmail
                    </span>
                  </div>

                  <div className="flex items-start gap-2">
                    {blueCheckmarkPassed === true ? (
                      <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" strokeWidth={3} />
                    ) : isPriorOrModified ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 shrink-0 mt-1.5" />
                    ) : blueCheckmarkPassed === false ? (
                      <X className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" strokeWidth={3} />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0 mt-1.5" />
                    )}
                    {result?.bimi.vmcSubjectDn ? (
                      <span
                        className={`leading-snug font-semibold break-words ${
                          blueCheckmarkPassed ? 'text-blue-400' : 'text-yellow-400'
                        }`}
                      >
                        Mark Type Check (OID {markTypeOid} = &quot;{markTypeRaw || 'None'}&quot;)-{blueCheckmarkPassed ? 'Blue Checkmark' : 'No Blue Checkmark'}
                      </span>
                    ) : (
                      <span className="text-slate-300 leading-snug">
                        Blue checkmark: <code className="text-blue-400">Registered Mark</code> or <code className="text-blue-400">Government Mark</code>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>
    </div>
  );
};
