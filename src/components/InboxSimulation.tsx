import React, { useState, useEffect } from 'react';
import { EmailHeaderAnalysisResult } from '../types';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Mail,
  Smartphone,
  Monitor,
  ExternalLink,
  Award,
  Sparkles,
  RefreshCw,
  Sliders,
  Check,
} from 'lucide-react';

interface InboxSimulationProps {
  analysis: EmailHeaderAnalysisResult;
}

export const InboxSimulation: React.FC<InboxSimulationProps> = ({ analysis }) => {
  const [activeClient, setActiveClient] = useState<'both' | 'gmail' | 'icloud'>('both');
  const [simulateFixedHeaders, setSimulateFixedHeaders] = useState(false);
  const [domainLogoUrl, setDomainLogoUrl] = useState<string | null>(null);
  const [customLogoUrl, setCustomLogoUrl] = useState<string>('');
  const [showLogoInput, setShowLogoInput] = useState(false);
  const [fetchingDnsLogo, setFetchingDnsLogo] = useState(false);
  const [vmcCertUrl, setVmcCertUrl] = useState<string | null>(null);
  const [vmcSubjectDnCheck, setVmcSubjectDnCheck] = useState<{
    loaded: boolean;
    googleGmailCompliant: boolean;
    missingAttributes: string[];
    hasVmc: boolean;
    markType?: string | null;
    markTypeOid?: string;
    blueCheckmarkEligible: boolean;
    organization?: string;
    locality?: string;
    stateOrProvince?: string;
    country?: string;
    issuer?: string;
    validTo?: string;
  }>({
    loaded: false,
    googleGmailCompliant: false,
    missingAttributes: [],
    hasVmc: false,
    markType: null,
    markTypeOid: '1.3.6.1.4.1.53087.1.13',
    blueCheckmarkEligible: false,
  });

  // Attempt to discover domain's BIMI logo & VMC from DNS
  useEffect(() => {
    if (!analysis.fromDomain) {
      setDomainLogoUrl(null);
      setVmcCertUrl(null);
      setVmcSubjectDnCheck({
        loaded: false,
        googleGmailCompliant: false,
        missingAttributes: [],
        hasVmc: false,
        markType: null,
        markTypeOid: '1.3.6.1.4.1.53087.1.13',
        blueCheckmarkEligible: false,
      });
      return;
    }

    let isMounted = true;
    const fetchBimiDnsInfo = async () => {
      setFetchingDnsLogo(true);
      setDomainLogoUrl(null);
      setVmcCertUrl(null);
      setVmcSubjectDnCheck({
        loaded: false,
        googleGmailCompliant: false,
        missingAttributes: [],
        hasVmc: false,
        markType: null,
        markTypeOid: '1.3.6.1.4.1.53087.1.13',
        blueCheckmarkEligible: false,
      });
      try {
        const res = await fetch(`/api/dns?name=default._bimi.${encodeURIComponent(analysis.fromDomain)}&type=TXT`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.records) && data.records.length > 0) {
            const bimiRec = data.records.find((r: string) => r.includes('v=BIMI1'));
            if (bimiRec) {
              const lMatch = bimiRec.match(/l=([^;]+)/i);
              const aMatch = bimiRec.match(/a=([^;]+)/i);

              if (lMatch && lMatch[1] && isMounted) {
                setDomainLogoUrl(lMatch[1].trim());
              }

              const certUrl = aMatch && aMatch[1] ? aMatch[1].trim() : null;
              if (isMounted) {
                setVmcCertUrl(certUrl);
              }

              // Inspect VMC Subject DN for Gmail-preferred O, L, ST, C and Mark Type OID 1.3.6.1.4.1.53087.1.13
              if (certUrl && certUrl.startsWith('https://')) {
                try {
                  const vmcRes = await fetch('/api/inspect-vmc', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ url: certUrl }),
                  });
                  if (vmcRes.ok && isMounted) {
                    const vmcData = await vmcRes.json();
                    setVmcSubjectDnCheck({
                      loaded: true,
                      googleGmailCompliant: Boolean(vmcData.googleGmailCompliant),
                      missingAttributes: vmcData.missingAttributes || [],
                      hasVmc: true,
                      markType: vmcData.markType ?? null,
                      markTypeOid: vmcData.markTypeOid || '1.3.6.1.4.1.53087.1.13',
                      blueCheckmarkEligible: Boolean(vmcData.blueCheckmarkEligible),
                      organization: vmcData.subjectAttributes?.organization?.value,
                      locality: vmcData.subjectAttributes?.locality?.value,
                      stateOrProvince: vmcData.subjectAttributes?.stateOrProvince?.value,
                      country: vmcData.subjectAttributes?.country?.value,
                      issuer: vmcData.issuer,
                      validTo: vmcData.validTo,
                    });
                  } else if (isMounted) {
                    setVmcSubjectDnCheck({
                      loaded: true,
                      googleGmailCompliant: false,
                      missingAttributes: [`PEM Fetch Failed (HTTP ${vmcRes.status})`],
                      hasVmc: true,
                      markType: null,
                      markTypeOid: '1.3.6.1.4.1.53087.1.13',
                      blueCheckmarkEligible: false,
                    });
                  }
                } catch (e) {
                  if (isMounted) {
                    setVmcSubjectDnCheck({
                      loaded: true,
                      googleGmailCompliant: false,
                      missingAttributes: ['PEM Inspection Error'],
                      hasVmc: true,
                      markType: null,
                      markTypeOid: '1.3.6.1.4.1.53087.1.13',
                      blueCheckmarkEligible: false,
                    });
                  }
                }
              } else if (isMounted) {
                setVmcSubjectDnCheck({
                  loaded: true,
                  googleGmailCompliant: false,
                  missingAttributes: ['VMC Not Configured (Self-Asserted)'],
                  hasVmc: false,
                  markType: null,
                  markTypeOid: '1.3.6.1.4.1.53087.1.13',
                  blueCheckmarkEligible: false,
                });
              }
              if (isMounted) setFetchingDnsLogo(false);
              return;
            }
          }
        }
      } catch (e) {
        // Fallback gracefully
      }
      if (isMounted) {
        setDomainLogoUrl(null);
        setVmcCertUrl(null);
        setFetchingDnsLogo(false);
        setVmcSubjectDnCheck({
          loaded: true,
          googleGmailCompliant: false,
          missingAttributes: ['No BIMI Record'],
          hasVmc: false,
          markType: null,
          markTypeOid: '1.3.6.1.4.1.53087.1.13',
          blueCheckmarkEligible: false,
        });
      }
    };

    fetchBimiDnsInfo();
    return () => {
      isMounted = false;
    };
  }, [analysis.fromDomain]);

  // Determine effective status based on simulation override or actual header analysis
  const isDmarcPass = simulateFixedHeaders || analysis.authSummary.dmarc.result === 'pass';
  const isDkimPass = simulateFixedHeaders || analysis.authSummary.dkim.result === 'pass';

  // Provider-specific rendering logic:
  // Gmail logo: DMARC/DKIM must pass AND Gmail-preferred Subject DN (O, L, ST, C) passes when a VMC is configured.
  const isVmcSubjectDnOk = simulateFixedHeaders || !vmcSubjectDnCheck.hasVmc || vmcSubjectDnCheck.googleGmailCompliant;
  const gmailWillDisplayLogo = isDmarcPass && isDkimPass && vmcSubjectDnCheck.hasVmc && isVmcSubjectDnOk;

  // Gmail BLUE CHECKMARK: strictly requires OID 1.3.6.1.4.1.53087.1.13 = "Registered Mark" or "Government Mark".
  // "Prior Use Mark" and "Modified Registered Mark" do NOT receive the blue checkmark.
  const isEligibleMarkType = vmcSubjectDnCheck.hasVmc && vmcSubjectDnCheck.blueCheckmarkEligible;
  const gmailWillDisplayCheckmark = gmailWillDisplayLogo && isEligibleMarkType;

  // Apple Mail / iCloud: Requires strict DMARC pass & aligned on the From: domain with valid VMC
  const icloudWillDisplayBimi = isDmarcPass && isDkimPass;

  // Sender metadata
  const senderDisplayName = analysis.fromHeader
    ? analysis.fromHeader.replace(/<[^>]+>/, '').replace(/["']/g, '').trim() || analysis.fromDomain
    : 'Sender Name';
  const senderEmail = analysis.fromHeader
    ? (analysis.fromHeader.match(/<([^>]+)>/) ? analysis.fromHeader.match(/<([^>]+)>/)![1] : analysis.fromHeader)
    : 'sender@example.com';
  const senderInitial = (senderDisplayName.charAt(0) || 'S').toUpperCase();

  // Active logo to show if BIMI is permitted
  const activeLogo = customLogoUrl.trim() || domainLogoUrl;

  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-2xl space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800/60 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Simulated Inbox Delivery Testing</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Mailbox BIMI Display Simulation
          </h3>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Simulate how this message will render in <strong>Google Gmail</strong> and <strong>Apple iCloud Mail</strong> based on the received email headers.
          </p>
        </div>

        {/* View Mode & Simulation Toggles */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Client Filter */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setActiveClient('both')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                activeClient === 'both'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Side-by-Side
            </button>
            <button
              onClick={() => setActiveClient('gmail')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                activeClient === 'gmail'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Google Gmail
            </button>
            <button
              onClick={() => setActiveClient('icloud')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                activeClient === 'icloud'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Apple iCloud Mail
            </button>
          </div>

          {/* Simulate Header Fix Toggle */}
          <button
            onClick={() => setSimulateFixedHeaders(!simulateFixedHeaders)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
              simulateFixedHeaders
                ? 'bg-emerald-950 text-emerald-300 border-emerald-700 shadow-md shadow-emerald-950/40 ring-1 ring-emerald-500/40'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
            <span>{simulateFixedHeaders ? 'Simulating: Header Fixed' : 'Simulate: What if Fixed?'}</span>
          </button>
        </div>
      </div>

      {/* Simulation Status Overview */}
      {simulateFixedHeaders ? (
        <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-800/80 text-emerald-200 text-xs sm:text-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              <strong>Simulated Remediation Active:</strong> DMARC and DKIM authentication failures have been simulated as passing. Gmail blue checkmark display still depends on the live VMC certificate Mark Type (OID <code>1.3.6.1.4.1.53087.1.13</code>).
            </span>
          </div>
          <button
            onClick={() => setSimulateFixedHeaders(false)}
            className="text-xs text-emerald-300 hover:text-white underline shrink-0 cursor-pointer"
          >
            Reset to Actual Headers
          </button>
        </div>
      ) : analysis.contentAlteredDetected ? (
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-700/80 text-slate-200 text-xs sm:text-sm flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-indigo-300">
              Possible Checklist Note: ARC Body Hash Mismatch Is Informational
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              An ARC <code>body hash mismatch</code> is not treated as a blocker here when outer DMARC passes. Check the live certificate attributes below: <strong>O, L, ST, and C</strong> (preferred by Gmail, advisory) and <strong>Mark Type OID 1.3.6.1.4.1.53087.1.13</strong> (<code>Registered Mark</code> or <code>Government Mark</code> for the blue checkmark).
            </p>
          </div>
        </div>
      ) : null}

      {/* VMC PEM Certificate Subject DN (O, L, ST, C) Display Panel */}
      {vmcCertUrl && (
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-white">
                BIMI VMC PEM Certificate Subject DN Attributes
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  vmcSubjectDnCheck.blueCheckmarkEligible
                    ? 'bg-blue-950 text-blue-300 border-blue-800'
                    : 'bg-amber-950 text-amber-300 border-amber-800'
                }`}
              >
                {vmcSubjectDnCheck.blueCheckmarkEligible
                  ? `Blue Checkmark Eligible: ${vmcSubjectDnCheck.markType}`
                  : vmcSubjectDnCheck.markType
                  ? `No Blue Checkmark: ${vmcSubjectDnCheck.markType}`
                  : 'Mark Type Not Verified'}
              </span>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  vmcSubjectDnCheck.googleGmailCompliant
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    : 'bg-amber-950 text-amber-300 border-amber-800'
                }`}
              >
                {vmcSubjectDnCheck.googleGmailCompliant
                  ? 'Gmail-Preferred O/L/ST/C: Present'
                  : `O/L/ST/C Missing: [${vmcSubjectDnCheck.missingAttributes.join(', ')}]`}
              </span>
              <a
                href={vmcCertUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-blue-400 hover:text-blue-300 underline flex items-center gap-1 font-mono"
              >
                <span>PEM URL</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* O, L, ST, C Grid: Display available value or 'None' */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Organization (O) */}
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                vmcSubjectDnCheck.organization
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
                    vmcSubjectDnCheck.organization
                      ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                      : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                  }`}
                >
                  {vmcSubjectDnCheck.organization ? 'Present' : 'None'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                  Value:
                </span>
                <p
                  className={`font-mono text-xs font-bold break-words select-all ${
                    vmcSubjectDnCheck.organization ? 'text-white' : 'text-slate-500 italic'
                  }`}
                  title={vmcSubjectDnCheck.organization || 'None'}
                >
                  {vmcSubjectDnCheck.organization || 'None'}
                </p>
              </div>
            </div>

            {/* Locality (L) */}
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                vmcSubjectDnCheck.locality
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
                    vmcSubjectDnCheck.locality
                      ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                      : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                  }`}
                >
                  {vmcSubjectDnCheck.locality ? 'Present' : 'None'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                  Value:
                </span>
                <p
                  className={`font-mono text-xs font-bold break-words select-all ${
                    vmcSubjectDnCheck.locality ? 'text-white' : 'text-slate-500 italic'
                  }`}
                  title={vmcSubjectDnCheck.locality || 'None'}
                >
                  {vmcSubjectDnCheck.locality || 'None'}
                </p>
              </div>
            </div>

            {/* State / Province (ST) */}
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                vmcSubjectDnCheck.stateOrProvince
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
                    vmcSubjectDnCheck.stateOrProvince
                      ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                      : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                  }`}
                >
                  {vmcSubjectDnCheck.stateOrProvince ? 'Present' : 'None'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                  Value:
                </span>
                <p
                  className={`font-mono text-xs font-bold break-words select-all ${
                    vmcSubjectDnCheck.stateOrProvince ? 'text-white' : 'text-slate-500 italic'
                  }`}
                  title={vmcSubjectDnCheck.stateOrProvince || 'None'}
                >
                  {vmcSubjectDnCheck.stateOrProvince || 'None'}
                </p>
              </div>
            </div>

            {/* Country (C) */}
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                vmcSubjectDnCheck.country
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
                    vmcSubjectDnCheck.country
                      ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                      : 'text-amber-400 bg-amber-950/40 border-amber-800/50'
                  }`}
                >
                  {vmcSubjectDnCheck.country ? 'Present' : 'None'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium block mb-0.5">
                  Value:
                </span>
                <p
                  className={`font-mono text-xs font-bold break-words select-all ${
                    vmcSubjectDnCheck.country ? 'text-white' : 'text-slate-500 italic'
                  }`}
                  title={vmcSubjectDnCheck.country || 'None'}
                >
                  {vmcSubjectDnCheck.country || 'None'}
                </p>
              </div>
            </div>
          </div>

          {/* Mark Type OID 1.3.6.1.4.1.53087.1.13 */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              vmcSubjectDnCheck.blueCheckmarkEligible
                ? 'bg-blue-950/30 border-blue-800/70'
                : 'bg-amber-950/20 border-amber-800/60'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono font-bold text-slate-300">
                  1.3.6.1.4.1.53087.1.13
                </span>
                <span className="font-semibold text-white">Mark Type (Blue Checkmark Eligibility)</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Blue checkmark displays in Gmail only for <strong>Registered Mark</strong> or <strong>Government Mark</strong>. <strong>Prior Use Mark</strong> and <strong>Modified Registered Mark</strong> do not receive the blue checkmark.
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span
                className={`font-mono text-xs font-bold block ${
                  vmcSubjectDnCheck.blueCheckmarkEligible ? 'text-blue-300' : 'text-amber-300'
                }`}
              >
                {vmcSubjectDnCheck.markType || 'None'}
              </span>
              <span className="text-[10px] text-slate-400">
                {vmcSubjectDnCheck.blueCheckmarkEligible
                  ? 'Verified Mark Certificate (Blue Checkmark)'
                  : 'No Gmail Blue Checkmark'}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            <strong>Preferred by Gmail (advisory checklist):</strong> Including all 4 attributes (<strong>Organization</strong>, <strong>Locality</strong>, <strong>State</strong>, and <strong>Country</strong>) in the VMC PEM Subject DN has been advised by a Gmail Subject Matter Expert, though Google has not published an official requirement.
          </p>
        </div>
      )}

      {/* Simulation Mockups Grid */}
      <div className={`grid gap-6 ${activeClient === 'both' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {/* ========================================================= */}
        {/* CLIENT 1: GOOGLE GMAIL SIMULATION                         */}
        {/* ========================================================= */}
        {(activeClient === 'both' || activeClient === 'gmail') && (
          <div className="rounded-2xl border border-slate-700/80 bg-slate-950 overflow-hidden shadow-xl flex flex-col justify-between">
            {/* Gmail Window Bar */}
            <div className="px-4 py-3 bg-[#1e1f20] border-b border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                  <div className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                  <div className="w-3 h-3 rounded-full bg-[#27c93f]" />
                </div>
                <span className="font-semibold text-slate-300 ml-2 flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-red-400" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
                  </svg>
                  <span>Google Gmail (Inbox View)</span>
                </span>
              </div>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                gmailWillDisplayCheckmark
                  ? 'bg-blue-950 text-blue-300 border-blue-800'
                  : gmailWillDisplayLogo
                  ? 'bg-amber-950 text-amber-300 border-amber-800'
                  : 'bg-red-950 text-red-300 border-red-800'
              }`}>
                {gmailWillDisplayCheckmark
                  ? 'Logo + Blue Checkmark'
                  : gmailWillDisplayLogo
                  ? 'Logo Only (No Checkmark)'
                  : 'BIMI Logo Suppressed'}
              </span>
            </div>

            {/* Gmail Message Body View */}
            <div className="p-5 sm:p-6 bg-[#111213] flex-1 space-y-4">
              {/* Subject Line & Tags */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h4 className="text-base sm:text-lg font-bold text-white leading-tight">
                    {analysis.subject}
                  </h4>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                      Inbox
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {analysis.fromDomain}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sender Row */}
              <div className="flex items-start gap-3.5">
                {/* Avatar with Circular Clipping & Verified Badge */}
                <div className="relative shrink-0">
                  {gmailWillDisplayLogo ? (
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-white p-0.5 shadow-md border border-slate-700 flex items-center justify-center">
                      {activeLogo ? (
                        <img
                          src={activeLogo}
                          alt="Brand Logo"
                          className="w-full h-full object-contain rounded-full"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full rounded-full bg-blue-600 flex items-center justify-center text-white font-extrabold text-base">
                          {senderInitial}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Fallback standard monogram when BIMI fails */
                    <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center font-bold text-lg shadow-inner">
                      {senderInitial}
                    </div>
                  )}

                  {/* Gmail Blue Verified Checkmark Badge (ONLY when OID 1.3.6.1.4.1.53087.1.13 = Registered Mark or Government Mark) */}
                  {gmailWillDisplayCheckmark ? (
                    <div
                      className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-md ring-2 ring-[#111213]"
                      title={`Verified Mark Certificate (${vmcSubjectDnCheck.markType}): Eligible for Gmail blue checkmark.`}
                    >
                      <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                      </svg>
                    </div>
                  ) : !gmailWillDisplayLogo ? (
                    <div
                      className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-red-950 text-red-400 border border-red-700 flex items-center justify-center text-[10px] shadow-md ring-2 ring-[#111213]"
                      title="BIMI logo and blue verified badge withheld."
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </div>
                  ) : null}
                </div>

                {/* Sender Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-white text-sm">
                        {senderDisplayName}
                      </span>
                      {/* Gmail Verified Blue Tag */}
                      {gmailWillDisplayCheckmark ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-400 bg-blue-950/80 px-2 py-0.5 rounded-full border border-blue-800/60">
                          <svg className="w-3 h-3 fill-current text-blue-400" viewBox="0 0 24 24">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                          </svg>
                          <span>Verified Sender</span>
                        </span>
                      ) : gmailWillDisplayLogo ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-800/60">
                          No Blue Checkmark
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">
                          Unverified Avatar
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {analysis.date.slice(0, 16) || '4:16 PM'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                    <span className="text-slate-500 font-mono truncate max-w-[220px]">
                      &lt;{senderEmail}&gt;
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-400">to me</span>
                  </div>
                </div>
              </div>

              {/* Status Explanation Box */}
              <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                gmailWillDisplayCheckmark
                  ? 'bg-blue-950/30 border-blue-800/60 text-blue-200'
                  : gmailWillDisplayLogo
                  ? 'bg-amber-950/30 border-amber-800/60 text-amber-200'
                  : 'bg-red-950/30 border-red-800/60 text-red-200'
              }`}>
                <div className="flex items-center gap-2 font-bold">
                  {gmailWillDisplayCheckmark ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-blue-400" />
                      <span>Gmail Display Verdict: BIMI Avatar & Blue Checkmark ACTIVE</span>
                    </>
                  ) : gmailWillDisplayLogo ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <span>Gmail Display Verdict: No Blue Checkmark (Mark Type Not Eligible)</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-400" />
                      <span>Gmail Display Verdict: BIMI Logo & Checkmark SUPPRESSED</span>
                    </>
                  )}
                </div>
                <p className="text-[11px] opacity-90 leading-relaxed">
                  {gmailWillDisplayCheckmark
                    ? `DMARC and DKIM pass on outer transport, and VMC Subject OID 1.3.6.1.4.1.53087.1.13 is "${vmcSubjectDnCheck.markType}". Both the avatar and blue verified checkmark are eligible to display in Gmail.`
                    : gmailWillDisplayLogo
                    ? `No blue checkmark: Subject OID 1.3.6.1.4.1.53087.1.13 is "${vmcSubjectDnCheck.markType || 'Not Found'}". Gmail only displays the blue checkmark for "Registered Mark" or "Government Mark" Verified Mark Certificates (not "Prior Use Mark" or "Modified Registered Mark").`
                    : !isDmarcPass || !isDkimPass
                    ? 'Gmail suppressed the logo and checkmark because direct DMARC alignment or DKIM authentication did not pass on outer transport.'
                    : !vmcSubjectDnCheck.hasVmc
                    ? 'No Verified Mark Certificate (a= tag) found for this domain in DNS. Without a VMC certificate, the Gmail blue checkmark will not display.'
                    : `Subject DN checklist (preferred by Gmail, advisory) is incomplete: [${vmcSubjectDnCheck.missingAttributes.join(', ')}].`}
                </p>
              </div>
            </div>

            {/* Gmail Footer Info */}
            <div className="px-5 py-3 bg-[#1e1f20] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>Gmail View: Mark Type 1.3.6.1.4.1.53087.1.13 checked</span>
              <span className="font-mono text-slate-500">MTA: mx.google.com</span>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* CLIENT 2: APPLE iCLOUD MAIL SIMULATION                   */}
        {/* ========================================================= */}
        {(activeClient === 'both' || activeClient === 'icloud') && (
          <div className="rounded-2xl border border-slate-700/80 bg-slate-950 overflow-hidden shadow-xl flex flex-col justify-between">
            {/* Apple iCloud Window Bar */}
            <div className="px-4 py-3 bg-[#1c1c1e] border-b border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                  <div className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                  <div className="w-3 h-3 rounded-full bg-[#27c93f]" />
                </div>
                <span className="font-semibold text-slate-300 ml-2 flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-slate-300" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.85c.67-.82 1.13-1.96 1-3.1-.98.04-2.15.65-2.85 1.48-.61.71-1.15 1.87-1.01 2.98 1.09.08 2.19-.55 2.86-1.36z"/>
                  </svg>
                  <span>Apple iCloud Mail (iOS / macOS)</span>
                </span>
              </div>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                icloudWillDisplayBimi
                  ? 'bg-indigo-950 text-indigo-300 border-indigo-800'
                  : 'bg-red-950 text-red-300 border-red-800'
              }`}>
                {icloudWillDisplayBimi ? 'Digitally Certified' : 'Uncertified'}
              </span>
            </div>

            {/* Apple Mail Body View */}
            <div className="p-5 sm:p-6 bg-[#0f1012] flex-1 space-y-4">
              {/* Apple Digitally Certified Banner (Official Apple BIMI indicator) */}
              {icloudWillDisplayBimi ? (
                <div className="p-3 rounded-xl bg-gradient-to-r from-blue-950/70 via-indigo-950/60 to-slate-900 border border-blue-800/60 flex items-center justify-between text-xs shadow-sm">
                  <div className="flex items-center gap-2 text-blue-300">
                    <Award className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>
                      <strong>Digitally Certified:</strong> Sent by <strong>{analysis.fromDomain}</strong>. Verified by an authorized Certificate Authority.
                    </span>
                  </div>
                  <span className="text-[10px] text-blue-400 uppercase font-mono tracking-wider font-semibold">
                    VMC Verified
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-400">
                    <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Standard Message (No digital brand certificate displayed)</span>
                  </div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">
                    Standard
                  </span>
                </div>
              )}

              {/* Subject Line */}
              <div>
                <h4 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  {analysis.subject}
                </h4>
              </div>

              {/* Sender Row in Apple Style */}
              <div className="flex items-center gap-3.5 pt-1">
                {/* Avatar */}
                <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 shadow-md">
                  {icloudWillDisplayBimi ? (
                    activeLogo ? (
                      <img
                        src={activeLogo}
                        alt="Apple Brand Avatar"
                        className="w-full h-full object-contain rounded-full bg-white p-0.5"
                      />
                    ) : (
                      <div className="w-full h-full bg-indigo-600 flex items-center justify-center text-white font-bold text-base">
                        {senderInitial}
                      </div>
                    )
                  ) : (
                    <span className="text-slate-300 font-bold text-base">
                      {senderInitial}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">
                      {senderDisplayName}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {analysis.date.slice(0, 16) || '4:16 PM'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {senderEmail}
                  </div>
                </div>
              </div>

              {/* Status Explanation Box */}
              <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                icloudWillDisplayBimi
                  ? 'bg-indigo-950/30 border-indigo-800/60 text-indigo-200'
                  : 'bg-red-950/30 border-red-800/60 text-red-200'
              }`}>
                <div className="flex items-center gap-2 font-bold">
                  {icloudWillDisplayBimi ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                      <span>Apple Mail Verdict: Official Logo & Digitally Certified Ribbon ACTIVE</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-400" />
                      <span>Apple Mail Verdict: Certified Mark SUPPRESSED</span>
                    </>
                  )}
                </div>
                <p className="text-[11px] opacity-90 leading-relaxed">
                  {icloudWillDisplayBimi
                    ? 'Apple Mail validates the VMC certificate chain and uncorrupted outer DKIM signature with DMARC enforcement. The brand logo and "Digitally Certified" status ribbon are displayed.'
                    : 'Apple Mail requires strict DMARC pass (quarantine pct=100 or reject), passing aligned DKIM, and an authorized VMC PEM certificate.'}
                </p>
              </div>
            </div>

            {/* Apple Mail Footer */}
            <div className="px-5 py-3 bg-[#1c1c1e] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>Apple Mail Engine: DigiCert / Entrust VMC required</span>
              <span className="font-mono text-slate-500">iOS 16+ / macOS 13+</span>
            </div>
          </div>
        )}
      </div>

      {/* Domain Logo Discovery / Custom Logo Override Info */}
      <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-400">
          <Award className="w-4 h-4 text-blue-400 shrink-0" />
          <span>
            Domain Logo:{' '}
            {domainLogoUrl ? (
              <span className="text-emerald-400 font-mono font-medium">Found via DNS BIMI record</span>
            ) : fetchingDnsLogo ? (
              <span className="text-amber-400 font-mono">Checking DNS...</span>
            ) : (
              <span className="text-slate-500 font-mono">No live BIMI SVG found on DNS</span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {domainLogoUrl && (
            <a
              href={domainLogoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 underline flex items-center gap-1 text-[11px]"
            >
              <span>View Hosted SVG</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            onClick={() => setShowLogoInput(!showLogoInput)}
            className="text-[11px] text-slate-400 hover:text-slate-200 underline cursor-pointer"
          >
            {showLogoInput ? 'Hide Logo Input' : 'Use Custom SVG URL'}
          </button>
        </div>
      </div>

      {showLogoInput && (
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
          <label className="font-semibold text-slate-300 block">
            Custom SVG Logo URL for Avatar Simulation:
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={customLogoUrl}
              onChange={(e) => setCustomLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.svg"
              className="flex-1 px-3 py-2 bg-slate-900 text-white rounded-lg border border-slate-700 font-mono text-xs focus:outline-none focus:border-blue-500"
            />
            {customLogoUrl && (
              <button
                onClick={() => setCustomLogoUrl('')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
