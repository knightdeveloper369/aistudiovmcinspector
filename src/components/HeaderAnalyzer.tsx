import React, { useState } from 'react';
import { EmailHeaderAnalysisResult } from '../types';
import { analyzeEmailHeaders } from '../services/headerAnalyzer';
import { StepByStepGuide } from './StepByStepGuide';
import { InboxSimulation } from './InboxSimulation';
import {
  Mail,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Copy,
  Check,
  Sparkles,
  ArrowRight,
  Info,
  Terminal,
  Search,
  Filter,
} from 'lucide-react';

// Preset sample 1: The user's exact case: ARC check fail + Body hash mismatch (Content altered in transit)
const SAMPLE_ARC_BODY_HASH_FAIL = `Delivered-To: customer@gmail.com
Received: by 2002:a05:6808:1497:b0:3c9:8000:0 with SMTP id abc-relay;
        Thu, 01 Oct 2026 09:20:15 -0700 (PDT)
ARC-Seal: i=2; a=rsa-sha256; t=1727799615; cv=fail;
        d=google.com; s=arc-20240605;
        b=N7F3u...
ARC-Message-Signature: i=2; a=rsa-sha256; c=relaxed/relaxed; d=google.com; s=arc-20240605;
        t=1727799615; c=relaxed/relaxed;
        bh=9X1mZ7gV...;
        h=to:subject:message-id:date:from:mime-version:dkim-signature;
        b=...
ARC-Authentication-Results: i=2; mx.google.com;
       dkim=fail (body hash did not verify) header.i=@brandacme.com header.s=k1;
       spf=softfail (google.com: domain of transitioning newsletter@brandacme.com does not designate 198.51.100.22 as permitted sender) smtp.mailfrom=newsletter@brandacme.com;
       dmarc=fail (p=REJECT sp=REJECT dis=REJECT) header.from=brandacme.com;
       arc=fail (as.1.google.com: body hash did not verify);
       bimi=fail (declined: content altered in transit)
Return-Path: <newsletter@brandacme.com>
Received: from mail-relay.forwarding-gateway.org (mail-relay.forwarding-gateway.org. [198.51.100.22])
        by mx.google.com with ESMTPS id xyz987
        for <customer@gmail.com>;
        Thu, 01 Oct 2026 09:20:14 -0700 (PDT)
Authentication-Results: mx.google.com;
       dkim=fail (body hash did not verify) header.i=@brandacme.com header.s=k1;
       spf=softfail (google.com: domain of transitioning newsletter@brandacme.com does not designate 198.51.100.22 as permitted sender) smtp.mailfrom=newsletter@brandacme.com;
       dmarc=fail (p=REJECT sp=REJECT dis=REJECT) header.from=brandacme.com;
       arc=fail (body hash did not verify);
       bimi=fail (declined: content altered in transit)
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;
        d=brandacme.com; s=k1;
        bh=ORIGINAL_HASH_123456=;
        h=from:to:subject:date:message-id;
        b=SignValABC...
From: "Acme Brand Global" <newsletter@brandacme.com>
To: customer@gmail.com
Subject: Your Monthly Statement (Forwarded via Corporate Filter)
Date: Thu, 01 Oct 2026 09:18:00 -0700
Message-ID: <stmt-2026-9988@brandacme.com>`;

// Preset sample 2: 100% Perfect BIMI & VMC Pass in Gmail
const SAMPLE_PERFECT_BIMI_PASS = `Delivered-To: recipient@gmail.com
Received: by 2002:a05:6808:1497:b0:3c9:8000:0 with SMTP id abc-relay;
        Thu, 01 Oct 2026 08:00:00 -0700 (PDT)
Return-Path: <security@cnn.com>
Received: from mail-out.cnn.com (mail-out.cnn.com. [157.166.226.25])
        by mx.google.com with ESMTPS id abc123
        for <recipient@gmail.com>;
        Thu, 01 Oct 2026 08:00:00 -0700 (PDT)
Received-SPF: pass (google.com: domain of security@cnn.com designates 157.166.226.25 as permitted sender) client-ip=157.166.226.25;
Authentication-Results: mx.google.com;
       dkim=pass header.i=@cnn.com header.s=default header.b="W7...";
       spf=pass (google.com: domain of security@cnn.com designates 157.166.226.25 as permitted sender) smtp.mailfrom=security@cnn.com;
       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=cnn.com;
       arc=pass (as.1.google.com: dkim=pass, spf=pass, dmarc=pass);
       bimi=pass header.d=cnn.com header.selector=default;
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;
        d=cnn.com; s=default;
        bh=47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=;
        h=from:to:subject:date:message-id;
        b=validSigValue...
From: "CNN News Alerts" <security@cnn.com>
To: recipient@gmail.com
Subject: Breaking News Update
Date: Thu, 01 Oct 2026 08:00:00 -0700
Message-ID: <alert-12345@cnn.com>`;

// Preset sample 3: DMARC Alignment Failure (DKIM signed by third-party ESP)
const SAMPLE_ALIGNMENT_FAIL = `Delivered-To: user@gmail.com
Authentication-Results: mx.google.com;
       dkim=pass header.i=@sendgrid.net header.s=smtpapi header.b="ABC...";
       spf=pass (google.com: domain of bounces@sendgrid.net designates 167.89.0.1 as permitted sender) smtp.mailfrom=bounces@sendgrid.net;
       dmarc=fail (p=REJECT sp=REJECT dis=REJECT) header.from=luxurybrand.com;
       bimi=skipped (DMARC policy not aligned with header.from);
Return-Path: <bounces@sendgrid.net>
From: "Luxury Brand" <vip@luxurybrand.com>
To: user@gmail.com
Subject: Exclusive Invitation
Date: Thu, 01 Oct 2026 07:30:00 -0700
Message-ID: <sg-email-999@sendgrid.net>`;

// Preset sample 4: Enterprise Gateway Disclaimer Alteration (Fictional Example)
const SAMPLE_FICTIONAL_GATEWAY_ARC_FAIL = `Delivered-To: recipient@gmail.com
Received: by 2002:a05:6f02:62a:b0:12a:5d43:8b07 with SMTP id 42csp4026849rce; Tue, 29 Sep 2026 04:16:46 -0700 (PDT)
ARC-Seal: i=2; a=rsa-sha256; t=1790680605; cv=fail; d=google.com; s=arc-20260327; b=m9L3qH9/v8QE7dUq...
ARC-Message-Signature: i=2; a=rsa-sha256; c=relaxed/relaxed; d=google.com; s=arc-20260327; bh=4pQnM16Gk8LCDZEDEnyymqABseRGDZ5kQpN/wQRZPWg=; b=OhP6vm7LGs...
ARC-Authentication-Results: i=2; mx.google.com; dkim=pass header.i=@novacorpglobal.com header.s=k2 header.b=s4F94EJU; arc=fail (body hash mismatch); spf=pass (google.com: domain of prvs=773227a618=sarah.connor@novacorpglobal.com designates 198.51.100.45 as permitted sender) smtp.mailfrom="prvs=773227a618=sarah.connor@novacorpglobal.com"; dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=novacorpglobal.com
Return-Path: <prvs=773227a618=sarah.connor@novacorpglobal.com>
Received-SPF: pass (google.com: domain of prvs=773227a618=sarah.connor@novacorpglobal.com designates 198.51.100.45 as permitted sender) client-ip=198.51.100.45;
Authentication-Results: mx.google.com; dkim=pass header.i=@novacorpglobal.com header.s=k2 header.b=s4F94EJU; arc=fail (body hash mismatch); spf=pass (google.com: domain of prvs=773227a618=sarah.connor@novacorpglobal.com designates 198.51.100.45 as permitted sender) smtp.mailfrom="prvs=773227a618=sarah.connor@novacorpglobal.com"; dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=novacorpglobal.com
DKIM-Signature: v=1; a=rsa-sha256; d=novacorpglobal.com; s=k2; c=relaxed/simple; bh=4pQnM16Gk8LCDZEDEnyymqABseRGDZ5kQpN/wQRZPWg=; b=s4F94EJU...;
ARC-Seal: i=1; a=rsa-sha256; s=arcselector10001; d=microsoft.com; cv=none; b=IPbEevC3...
ARC-Message-Signature: i=1; a=rsa-sha256; c=relaxed/relaxed; d=microsoft.com; s=arcselector10001; bh=H6/NFTevItfqYLgKMrPXwEDpj+khFv32tsdpldUGz44=; b=GkztPZWU...
From: "Sarah Connor (Enterprise IT)" <sarah.connor@novacorpglobal.com>
To: "recipient@gmail.com" <recipient@gmail.com>
Subject: Test email for BIMI
Date: Tue, 29 Sep 2026 11:16:39 +0000
Message-ID: <NOVAP287MB4158E4A6F48B8DD8EB1C370EDE8C2@NOVA.PROD.OUTLOOK.COM>`;

export const HeaderAnalyzer: React.FC = () => {
  const [headerInput, setHeaderInput] = useState<string>(SAMPLE_ARC_BODY_HASH_FAIL);
  const [analysis, setAnalysis] = useState<EmailHeaderAnalysisResult>(() =>
    analyzeEmailHeaders(SAMPLE_ARC_BODY_HASH_FAIL)
  );
  const [headerFilter, setHeaderFilter] = useState('');
  const [copiedRaw, setCopiedRaw] = useState(false);

  const handleAnalyze = (textToAnalyze?: string) => {
    const raw = textToAnalyze !== undefined ? textToAnalyze : headerInput;
    if (!raw.trim()) return;
    const result = analyzeEmailHeaders(raw);
    setAnalysis(result);
  };

  const loadPreset = (presetText: string) => {
    setHeaderInput(presetText);
    handleAnalyze(presetText);
  };

  const handleCopyRaw = () => {
    navigator.clipboard.writeText(headerInput);
    setCopiedRaw(true);
    setTimeout(() => setCopiedRaw(false), 2000);
  };

  const filteredHeaders = analysis.parsedHeaders.filter(
    h =>
      h.name.toLowerCase().includes(headerFilter.toLowerCase()) ||
      h.value.toLowerCase().includes(headerFilter.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-900/80 to-slate-950 p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-rose-950 text-rose-300 border border-rose-800/60 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-rose-400" />
            Received Email Internet Header & Content Alteration Inspector
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Email Header & ARC Blocker Analyzer
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
            Paste the raw RFC 822 Internet Headers from a received email (from Gmail "Show Original", Apple Mail "View Source", or Outlook "Message Details"). Detect critical blockers—such as an <strong>ARC check fail</strong> or <strong>body hash mismatch</strong>—which prove the message was altered in transit and causes mailbox providers to block BIMI logos.
          </p>

          {/* Quick Scenario Buttons */}
          <div className="mt-5 flex flex-wrap items-center gap-2 pt-4 border-t border-slate-800/80 text-xs">
            <span className="text-slate-400 font-medium">Load test scenarios:</span>
            <button
              onClick={() => loadPreset(SAMPLE_ARC_BODY_HASH_FAIL)}
              className="px-3 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-900/70 text-red-300 border border-red-800/60 font-medium transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
              <span>1. ARC Fail & Body Hash Mismatch (Blocker)</span>
            </button>
            <button
              onClick={() => loadPreset(SAMPLE_PERFECT_BIMI_PASS)}
              className="px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-800/60 font-medium transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>2. Perfect Pass (BIMI & VMC Ready)</span>
            </button>
            <button
              onClick={() => loadPreset(SAMPLE_ALIGNMENT_FAIL)}
              className="px-3 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/70 text-amber-300 border border-amber-800/60 font-medium transition-colors cursor-pointer"
            >
              <span>3. DMARC Alignment Failure</span>
            </button>
            <button
              onClick={() => loadPreset(SAMPLE_FICTIONAL_GATEWAY_ARC_FAIL)}
              className="px-3 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900/80 text-rose-300 border border-rose-800/70 font-medium transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              <span>4. Gateway Disclaimer Injection (Fictional Example)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Input Textarea Section */}
      <div className="bg-slate-900/70 p-6 rounded-3xl border border-slate-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-bold text-white">Raw Internet Email Headers</span>
            <span className="text-xs text-slate-500 font-mono">
              ({analysis.rawHeadersParsedCount} headers detected)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyRaw}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
            >
              {copiedRaw ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedRaw ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              onClick={() => handleAnalyze()}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/30 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Analyze Headers</span>
            </button>
          </div>
        </div>

        <textarea
          rows={8}
          value={headerInput}
          onChange={(e) => {
            setHeaderInput(e.target.value);
            handleAnalyze(e.target.value);
          }}
          placeholder="Paste raw email headers starting with Received:, Authentication-Results:, From:, etc."
          className="w-full p-4 bg-slate-950 text-slate-200 font-mono text-xs rounded-xl border border-slate-800 focus:border-blue-500 focus:outline-none selection:bg-blue-600 selection:text-white leading-relaxed"
        />

        <p className="text-[11px] text-slate-500 flex items-center gap-1">
          <Info className="w-3 h-3 text-slate-400" />
          <span>Tip: In Gmail, click the 3 dots next to Reply &rarr; "Show original" &rarr; Copy the top headers block.</span>
        </p>
      </div>

      {/* BIMI Blocker Verdict Banner */}
      <div
        className={`p-6 sm:p-7 rounded-3xl border shadow-xl transition-all ${
          analysis.bimiStatusVerdict === 'permitted'
            ? 'bg-gradient-to-br from-emerald-950/70 via-slate-900 to-slate-950 border-emerald-800/60'
            : analysis.bimiStatusVerdict === 'warning'
            ? 'bg-gradient-to-br from-amber-950/70 via-slate-900 to-slate-950 border-amber-800/60'
            : 'bg-gradient-to-br from-red-950/70 via-slate-900 to-slate-950 border-red-800/70'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                analysis.bimiStatusVerdict === 'permitted'
                  ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                  : analysis.bimiStatusVerdict === 'warning'
                  ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40'
                  : 'bg-red-600/20 text-red-400 border border-red-500/50'
              }`}
            >
              {analysis.bimiStatusVerdict === 'permitted' ? (
                <ShieldCheck className="w-8 h-8" />
              ) : analysis.bimiStatusVerdict === 'warning' ? (
                <AlertTriangle className="w-8 h-8" />
              ) : (
                <ShieldAlert className="w-8 h-8" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-xl sm:text-2xl font-bold text-white">
                  {analysis.bimiVerdictTitle}
                </h3>
              </div>
              <p className="text-sm text-slate-300 mt-1.5 leading-relaxed max-w-3xl">
                {analysis.bimiVerdictDescription}
              </p>
            </div>
          </div>

          {/* Quick metric pill */}
          <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 shrink-0 text-center">
            <span className="text-xs uppercase tracking-wider text-slate-400 block font-semibold mb-1">
              BIMI Eligibility
            </span>
            <span
              className={`text-base font-extrabold px-3 py-1 rounded-lg inline-block ${
                analysis.bimiStatusVerdict === 'permitted'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  : analysis.bimiStatusVerdict === 'warning'
                  ? 'bg-amber-950 text-amber-300 border border-amber-800'
                  : 'bg-red-950 text-red-300 border border-red-800'
              }`}
            >
              {analysis.bimiStatusVerdict === 'permitted'
                ? 'ELIGIBLE'
                : analysis.bimiStatusVerdict === 'warning'
                ? 'ALLOWED (WARNINGS)'
                : 'DISQUALIFIED / BLOCKED'}
            </span>
          </div>
        </div>
      </div>

      {/* Official Google Policy Verification Card */}
      {analysis.contentAlteredDetected && (
        <div className="p-6 rounded-3xl bg-gradient-to-br from-indigo-950/70 via-slate-900 to-slate-950 border-2 border-indigo-700/60 shadow-xl space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-white">
                  Official Google Policy: ARC Body Hash Mismatch & Gmail BIMI Evaluation
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-950 text-blue-300 border border-blue-700 uppercase">
                  Verified Google Source
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 mt-2 leading-relaxed">
                According to official Google sources, an ARC <code>body hash mismatch</code> in an email's <code>Authentication-Results</code> is <strong>not a determinant for whether the BIMI logo displays in Gmail</strong>, provided that direct transport DMARC passes on the <code>From:</code> domain (via passing SPF and/or direct aligned DKIM). <strong>Rather, the decisive requirement Google enforces is that the Verified Mark Certificate (VMC) must contain Organization (O), Locality (L), State/Province (ST), and Country (C) in the Subject DN.</strong>
              </p>
            </div>
          </div>

          {/* Key Google Requirements Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1.5">
              <span className="font-bold text-emerald-400 block flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>What Google Requires in Email Headers</span>
              </span>
              <p className="text-slate-300 leading-relaxed">
                Direct DMARC enforcement (<code className="text-emerald-300">p=quarantine pct=100</code> or <code className="text-emerald-300">p=reject</code>) on the exact RFC 5322 From: header domain, backed by direct aligned SPF or outer DKIM. Intermediate ARC body alterations do not negate outer transport DMARC.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1.5">
              <span className="font-bold text-amber-400 block flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>Mandatory VMC Subject DN Attributes</span>
              </span>
              <p className="text-slate-300 leading-relaxed">
                Google's VMC verification engine requires the X.509 certificate to include all four attributes: <strong>Organization (O)</strong>, <strong>Locality (L)</strong>, <strong>State/Province (ST)</strong>, and <strong>Country (C)</strong>. Use the Domain Inspector tab to verify your certificate.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Google Postmaster Tools & Bulk Stream Requirement Callout Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900/80 border border-blue-900/50 shadow-lg flex items-start gap-4">
        <div className="p-2.5 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400 shrink-0 mt-0.5">
          <Info className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <span>Google Postmaster Tools & Bulk Stream Policy Requirement</span>
            <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-blue-950 text-blue-300 border border-blue-800/60">
              Gmail Policy
            </span>
          </h4>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {analysis.googleReputationClause}
          </p>
        </div>
      </div>

      {/* Simulated Mailbox Delivery: Google Gmail vs Apple iCloud */}
      <InboxSimulation analysis={analysis} />

      {/* Identified Blockers List (Prominently Highlighted in Red) */}
      {analysis.blockers.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span>Identified Header Flaws & BIMI Blockers ({analysis.blockers.length})</span>
          </h3>

          <div className="space-y-3">
            {analysis.blockers.map((blocker) => (
              <div
                key={blocker.id}
                className={`p-5 rounded-2xl border transition-all ${
                  blocker.severity === 'fatal-blocker'
                    ? 'bg-red-950/40 border-red-800/80 shadow-md shadow-red-950/30'
                    : 'bg-amber-950/30 border-amber-800/60 shadow-md shadow-amber-950/20'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-1 shrink-0">
                    {blocker.severity === 'fatal-blocker' ? (
                      <span className="px-2 py-1 rounded-md bg-red-900/60 text-red-200 border border-red-700/80 text-[10px] font-extrabold uppercase tracking-wide">
                        FATAL BLOCKER
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-md bg-amber-900/60 text-amber-200 border border-amber-700/80 text-[10px] font-extrabold uppercase tracking-wide">
                        WARNING
                      </span>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <h4 className="text-base font-bold text-white">
                      {blocker.title}
                    </h4>

                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {blocker.description}
                    </p>

                    {blocker.technicalDetails && (
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs text-rose-300">
                        <span className="text-slate-500 mr-2">Parsed Finding:</span>
                        <code>{blocker.technicalDetails}</code>
                      </div>
                    )}

                    <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-slate-300">
                      <span className="font-semibold text-blue-400 block mb-1">
                        Remediation Guide:
                      </span>
                      <p>{blocker.fixRecommendation}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Authentication Matrix & Message Attributes Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Email Details & MTA (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 space-y-4">
          <h4 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
            <Mail className="w-4 h-4 text-blue-400" />
            <span>Message Envelope & Routing</span>
          </h4>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-slate-500 block">RFC 5322 From:</span>
              <span className="text-white font-mono font-semibold break-all">
                {analysis.fromHeader || 'None'}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block">From Domain:</span>
              <span className="text-blue-300 font-mono font-semibold">
                {analysis.fromDomain || 'None'}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block">Return-Path (Envelope Sender):</span>
              <span className="text-slate-300 font-mono break-all">
                {analysis.returnPath || 'None'}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block">Receiving Mail Transfer Agent (MTA):</span>
              <span className="text-slate-300 font-mono">
                {analysis.receivingMta}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block">Subject:</span>
              <span className="text-slate-200 truncate block">
                {analysis.subject}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block">Date:</span>
              <span className="text-slate-400 text-[11px]">
                {analysis.date}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Authentication Matrix Table (8 cols) */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-lg flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 bg-slate-800/60 border-b border-slate-800 flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Authentication & Integrity Matrix</span>
              </h4>
              <span className="text-xs text-slate-400">
                Evaluation by receiving MTA
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-3 font-semibold">Protocol</th>
                    <th className="p-3 font-semibold">MTA Result</th>
                    <th className="p-3 font-semibold">Integrity / Domain Alignment</th>
                    <th className="p-3 font-semibold text-center">BIMI Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-300">
                  {/* ARC */}
                  <tr className={analysis.authSummary.arc.result === 'fail' ? 'bg-red-950/20' : ''}>
                    <td className="p-3 font-semibold text-white">
                      ARC (Chain of Custody)
                    </td>
                    <td className="p-3">
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded ${
                          analysis.authSummary.arc.result === 'pass'
                            ? 'text-emerald-400 bg-emerald-950/60'
                            : analysis.authSummary.arc.result === 'fail'
                            ? 'text-red-400 bg-red-950/80'
                            : 'text-slate-400 bg-slate-800'
                        }`}
                      >
                        {analysis.authSummary.arc.result.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3">
                      {analysis.authSummary.arc.bodyHashMismatchDetected ? (
                        <span className="text-red-400 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Body hash mismatch (Content altered!)
                        </span>
                      ) : analysis.authSummary.arc.result === 'pass' ? (
                        <span className="text-emerald-400">Valid chain (unmodified)</span>
                      ) : (
                        <span className="text-slate-400">Direct delivery / No ARC chain</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {analysis.authSummary.arc.result === 'fail' ? (
                        <span className="text-red-400 font-bold">FATAL BLOCKER</span>
                      ) : (
                        <span className="text-emerald-400 font-bold">OK</span>
                      )}
                    </td>
                  </tr>

                  {/* DKIM */}
                  <tr className={analysis.authSummary.dkim.result === 'fail' ? 'bg-red-950/20' : ''}>
                    <td className="p-3 font-semibold text-white">
                      DKIM (Digital Signature)
                    </td>
                    <td className="p-3">
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded ${
                          analysis.authSummary.dkim.result === 'pass'
                            ? 'text-emerald-400 bg-emerald-950/60'
                            : 'text-red-400 bg-red-950/80'
                        }`}
                      >
                        {analysis.authSummary.dkim.result.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3">
                      {analysis.authSummary.dkim.bodyHashStatus === 'mismatch' ? (
                        <span className="text-red-400 font-bold">
                          Body hash verification failed!
                        </span>
                      ) : (
                        <span>
                          d={analysis.authSummary.dkim.domain || 'N/A'}{' '}
                          {analysis.authSummary.dkim.alignedWithFrom ? (
                            <span className="text-emerald-400 font-semibold">(Aligned)</span>
                          ) : (
                            <span className="text-amber-400 font-semibold">(Unaligned)</span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {analysis.authSummary.dkim.result === 'fail' ? (
                        <span className="text-red-400 font-bold">FATAL BLOCKER</span>
                      ) : analysis.authSummary.dkim.alignedWithFrom ? (
                        <span className="text-emerald-400 font-bold">OK</span>
                      ) : (
                        <span className="text-amber-400 font-bold">WARNING</span>
                      )}
                    </td>
                  </tr>

                  {/* DMARC */}
                  <tr className={analysis.authSummary.dmarc.result === 'fail' ? 'bg-red-950/20' : ''}>
                    <td className="p-3 font-semibold text-white">
                      DMARC Enforcement
                    </td>
                    <td className="p-3">
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded ${
                          analysis.authSummary.dmarc.result === 'pass'
                            ? 'text-emerald-400 bg-emerald-950/60'
                            : 'text-red-400 bg-red-950/80'
                        }`}
                      >
                        {analysis.authSummary.dmarc.result.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3">
                      Policy: {analysis.authSummary.dmarc.policy || 'none'} on{' '}
                      {analysis.authSummary.dmarc.domain || analysis.fromDomain}
                    </td>
                    <td className="p-3 text-center">
                      {analysis.authSummary.dmarc.result === 'pass' ? (
                        <span className="text-emerald-400 font-bold">OK</span>
                      ) : (
                        <span className="text-red-400 font-bold">FATAL BLOCKER</span>
                      )}
                    </td>
                  </tr>

                  {/* SPF */}
                  <tr>
                    <td className="p-3 font-semibold text-white">
                      SPF (Sender Validation)
                    </td>
                    <td className="p-3">
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded ${
                          analysis.authSummary.spf.result === 'pass'
                            ? 'text-emerald-400 bg-emerald-950/60'
                            : analysis.authSummary.spf.result === 'softfail'
                            ? 'text-amber-400 bg-amber-950/60'
                            : 'text-red-400 bg-red-950/80'
                        }`}
                      >
                        {analysis.authSummary.spf.result.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3">
                      smtp.mailfrom={analysis.authSummary.spf.domain || 'N/A'}{' '}
                      {analysis.authSummary.spf.alignedWithFrom ? (
                        <span className="text-emerald-400 font-semibold">(Aligned)</span>
                      ) : (
                        <span className="text-amber-400 font-semibold">(Unaligned)</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {analysis.authSummary.spf.result === 'fail' ? (
                        <span className="text-red-400 font-bold">FAIL</span>
                      ) : analysis.authSummary.spf.result === 'softfail' ? (
                        <span className="text-amber-400 font-bold">WARNING</span>
                      ) : (
                        <span className="text-emerald-400 font-bold">OK</span>
                      )}
                    </td>
                  </tr>

                  {/* BIMI Header Result */}
                  {analysis.authSummary.bimi.result !== 'none' && (
                    <tr className={analysis.authSummary.bimi.result === 'fail' || analysis.authSummary.bimi.result === 'skipped' ? 'bg-red-950/20' : ''}>
                      <td className="p-3 font-semibold text-white">
                        BIMI Provider Status
                      </td>
                      <td className="p-3">
                        <span
                          className={`font-mono font-bold px-2 py-0.5 rounded ${
                            analysis.authSummary.bimi.result === 'pass'
                              ? 'text-emerald-400 bg-emerald-950/60'
                              : 'text-red-400 bg-red-950/80'
                          }`}
                        >
                          {analysis.authSummary.bimi.result.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3 text-slate-300">
                        {analysis.authSummary.bimi.declinedReason ||
                          analysis.authSummary.bimi.details ||
                          'Evaluated by mailbox provider'}
                      </td>
                      <td className="p-3 text-center">
                        {analysis.authSummary.bimi.result === 'pass' ? (
                          <span className="text-emerald-400 font-bold">RENDERED</span>
                        ) : (
                          <span className="text-red-400 font-bold">DECLINED</span>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Step-by-Step Resolution Guides if Blockers Exist */}
      {analysis.guides.length > 0 && (
        <StepByStepGuide
          title="Step-by-Step Resolution Guide to Fix Email Header & Content Alteration Blockers"
          guides={analysis.guides}
          defaultOpen={true}
        />
      )}

      {/* Parsed Headers Browser */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-lg">
        <div className="px-5 py-4 bg-slate-800/60 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-400" />
            <span>Parsed Headers Inspector ({filteredHeaders.length} of {analysis.parsedHeaders.length})</span>
          </h4>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={headerFilter}
              onChange={(e) => setHeaderFilter(e.target.value)}
              placeholder="Filter headers (e.g. arc, dkim)..."
              className="pl-8 pr-3 py-1 bg-slate-950 text-xs text-white rounded-lg border border-slate-700 focus:outline-none focus:border-blue-500 w-56"
            />
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-800 text-xs font-mono">
          {filteredHeaders.map((header, idx) => (
            <div key={idx} className="p-3 hover:bg-slate-950/60 transition-colors flex flex-col sm:flex-row gap-1 sm:gap-4">
              <span className="text-blue-400 font-semibold sm:w-48 shrink-0 break-all">
                {header.name}:
              </span>
              <span className="text-slate-300 break-all select-all flex-1">
                {header.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
