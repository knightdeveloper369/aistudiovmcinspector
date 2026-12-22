/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
    </div>
  );
}
