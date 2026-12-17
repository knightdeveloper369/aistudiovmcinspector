/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { Header } from './components/Header';
import { DomainInspector } from './components/DomainInspector';
import { FileHashChecker } from './components/FileHashChecker';
import { SvgValidator } from './components/SvgValidator';
import { HeaderAnalyzer } from './components/HeaderAnalyzer';
import {
  ShieldCheck,
  Award,
  FileCheck2,
  Image,
  ExternalLink,
  BookOpen,
  CheckCircle,
  MailCheck,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'domain' | 'hash' | 'svg' | 'headers'>('domain');
  const [selectedSvgUrl, setSelectedSvgUrl] = useState<string | undefined>(undefined);
  const [selectedSvgContent, setSelectedSvgContent] = useState<string | undefined>(undefined);

  // Transition helper: from Domain Inspector to SVG Validator
  const handleInspectSvgUrl = (url: string) => {
    setSelectedSvgUrl(url);
    setSelectedSvgContent(undefined);
    setActiveTab('svg');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Transition helper: from Hash Checker to SVG Validator
  const handleLoadIntoSvgValidator = (content: string) => {
    setSelectedSvgContent(content);
    setSelectedSvgUrl(undefined);
    setActiveTab('svg');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearExternal = () => {
    setSelectedSvgUrl(undefined);
    setSelectedSvgContent(undefined);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-blue-600 selection:text-white">
      {/* Top Header */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Tool 1: Domain Inspector (State retained on tab switch) */}
        <div className={activeTab === 'domain' ? 'block' : 'hidden'}>
          <DomainInspector onInspectSvgUrl={handleInspectSvgUrl} />
        </div>

        {/* Tool 2: File Hash Checker (State retained on tab switch) */}
        <div className={activeTab === 'hash' ? 'block' : 'hidden'}>
          <FileHashChecker onLoadIntoSvgValidator={handleLoadIntoSvgValidator} />
        </div>

        {/* Tool 3: SVG Tiny P/S Validator (State retained on tab switch) */}
        <div className={activeTab === 'svg' ? 'block' : 'hidden'}>
          <SvgValidator
            initialSvgUrl={selectedSvgUrl}
            initialSvgContent={selectedSvgContent}
            onClearExternal={handleClearExternal}
          />
        </div>

        {/* Tool 4: Email Header Analyzer (State retained on tab switch) */}
        <div className={activeTab === 'headers' ? 'block' : 'hidden'}>
          <HeaderAnalyzer />
        </div>

        {/* Informational Knowledgebase / Reference Section */}
        <section className="mt-16 pt-12 border-t border-slate-800/80">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h3 className="text-xl sm:text-2xl font-bold text-white">
              VMC & BIMI Compliance Standards Quick Reference
            </h3>
            <p className="text-sm text-slate-400 mt-2">
              Verified Mark Certificates (VMC) provide cryptographic proof of trademark ownership for BIMI visual indicators in Gmail, Apple Mail, and Yahoo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {/* SPF Card */}
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold text-xs mb-3">
                1
              </div>
              <h4 className="font-bold text-white text-sm">SPF Authentication</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Published at apex with &le; 10 DNS lookups and ends in <code className="text-blue-400">~all</code> or <code className="text-blue-400">-all</code>. Multiple records forbidden.
              </p>
            </div>

            {/* DKIM Card */}
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center font-bold text-xs mb-3">
                2
              </div>
              <h4 className="font-bold text-white text-sm">DKIM Signatures</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Cryptographic digital signature with alignment. 2048-bit RSA keys or Ed25519 required for VMC standards.
              </p>
            </div>

            {/* DMARC Card */}
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-600/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-3">
                3
              </div>
              <h4 className="font-bold text-white text-sm">DMARC Enforcement</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Mandatory policy of <code className="text-emerald-400">p=quarantine</code> (<code className="text-emerald-400">pct=100</code>) or <code className="text-emerald-400">p=reject</code>.
              </p>
            </div>

            {/* BIMI & VMC Card */}
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-purple-600/20 text-purple-400 flex items-center justify-center font-bold text-xs mb-3">
                4
              </div>
              <h4 className="font-bold text-white text-sm">BIMI & VMC Record</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                TXT record at <code className="text-purple-400">default._bimi.domain</code> pointing to SVG Tiny P/S (<code className="text-purple-400">l=</code>) and VMC PEM (<code className="text-purple-400">a=</code>).
              </p>
            </div>

            {/* VMC Subject DN & Google Policy Card */}
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-amber-600/20 text-amber-400 flex items-center justify-center font-bold text-xs mb-3">
                5
              </div>
              <h4 className="font-bold text-white text-sm">VMC Subject DN</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Google requires <code className="text-amber-400">O</code>, <code className="text-amber-400">L</code>, <code className="text-amber-400">ST</code>, and <code className="text-amber-400">C</code> in the VMC Subject DN; ARC body hash mismatch alone does not block Gmail BIMI if DMARC passes.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span className="text-slate-400 font-medium">VMC Inspector</span>
            <span>• BIMI & Verified Mark Certificate Diagnostic Suite</span>
          </div>
          <div className="text-slate-500">
            Conforms to AuthIndicators Working Group & RFC 7489 / RFC 7208 / SVG Tiny 1.2 P/S standards
          </div>
        </div>
      </footer>
      <Analytics />
    </div>
  );
}
