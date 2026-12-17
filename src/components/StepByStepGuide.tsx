import React, { useState } from 'react';
import { StepGuide } from '../types';
import { Check, Copy, HelpCircle, ChevronDown, ChevronUp, Terminal } from 'lucide-react';

interface StepByStepGuideProps {
  title?: string;
  guides: StepGuide[];
  defaultOpen?: boolean;
}

export const StepByStepGuide: React.FC<StepByStepGuideProps> = ({
  title = 'Step-by-Step Resolution Guide',
  guides,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  if (!guides || guides.length === 0) return null;

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="mt-4 border border-slate-700/80 rounded-xl bg-slate-900/60 overflow-hidden shadow-sm">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 bg-slate-800/60 hover:bg-slate-800 flex items-center justify-between transition-colors text-left"
      >
        <div className="flex items-center gap-2.5">
          <HelpCircle className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-200">{title}</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-800/50">
            {guides.length} {guides.length === 1 ? 'Step' : 'Steps'}
          </span>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {isOpen && (
        <div className="p-4 sm:p-5 space-y-4 text-sm divide-y divide-slate-800/80">
          {guides.map((guide, idx) => (
            <div key={idx} className={idx > 0 ? 'pt-4' : ''}>
              <div className="flex items-start gap-3">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600/20 text-blue-400 font-bold text-xs shrink-0 border border-blue-500/30">
                  {guide.step || idx + 1}
                </span>
                <div className="flex-1">
                  <h4 className="font-semibold text-slate-100 text-sm mb-1">
                    {guide.title}
                  </h4>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-2.5">
                    {guide.description}
                  </p>

                  {guide.commandOrSnippet && (
                    <div className="relative group mt-2">
                      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-950 text-slate-400 text-xs rounded-t-lg border-x border-t border-slate-800">
                        <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                          <Terminal className="w-3.5 h-3.5 text-blue-400" />
                          {guide.snippetType === 'dns'
                            ? 'Recommended DNS TXT Record'
                            : guide.snippetType === 'xml'
                            ? 'SVG Code Snippet'
                            : 'Configuration Value'}
                        </span>
                        <button
                          onClick={() => handleCopy(guide.commandOrSnippet!, idx)}
                          className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                          title="Copy snippet"
                        >
                          {copiedIndex === idx ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-slate-400" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 bg-slate-950 text-blue-300 font-mono text-xs overflow-x-auto rounded-b-lg border border-slate-800 leading-normal selection:bg-blue-600 selection:text-white">
                        <code>{guide.commandOrSnippet}</code>
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
