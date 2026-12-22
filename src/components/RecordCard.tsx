import React, { useState } from 'react';
import { StatusType, StepGuide } from '../types';
import { CheckCircle2, XCircle, AlertTriangle, Info, Copy, Check, ArrowRight } from 'lucide-react';
import { StepByStepGuide } from './StepByStepGuide';

interface RecordCardProps {
  title: string;
  subtitle: string;
  status: StatusType;
  rawRecord: string | null;
  dnsHost: string;
  issues: string[];
  recommendations: string[];
  guides: StepGuide[];
  criteria: {
    label: string;
    passed: boolean;
    note?: string;
    noteClassName?: string;
    variant?: 'default' | 'info-blue' | 'info-yellow';
  }[];
  actionButton?: {
    label: string;
    onClick: () => void;
  };
  children?: React.ReactNode;
}

export const RecordCard: React.FC<RecordCardProps> = ({
  title,
  subtitle,
  status,
  rawRecord,
  dnsHost,
  issues,
  recommendations,
  guides,
  criteria,
  actionButton,
  children,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (rawRecord) {
      navigator.clipboard.writeText(rawRecord);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case 'pass':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 text-emerald-400 border border-emerald-700/50 shadow-sm shadow-emerald-900/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            PASS (VMC Compliant)
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-950/80 text-amber-400 border border-amber-700/50 shadow-sm shadow-amber-900/30">
            <AlertTriangle className="w-3.5 h-3.5" />
            WARNING (Review Required)
          </span>
        );
      case 'fail':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-950/80 text-red-400 border border-red-700/50 shadow-sm shadow-red-900/30">
            <XCircle className="w-3.5 h-3.5" />
            FAIL (Disqualified for VMC)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700">
            <Info className="w-3.5 h-3.5" />
            INFO
          </span>
        );
    }
  };

  return (
    <div
      className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
        status === 'pass'
          ? 'bg-slate-900/60 border-emerald-900/40 shadow-lg shadow-emerald-950/20'
          : status === 'fail'
          ? 'bg-slate-900/70 border-red-900/50 shadow-lg shadow-red-950/30'
          : 'bg-slate-900/60 border-amber-900/40 shadow-lg shadow-amber-950/20'
      }`}
    >
      {/* Top Card Header */}
      <div className="p-5 sm:p-6 border-b border-slate-800/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-bold text-white">{title}</h3>
              {getStatusBadge()}
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">{subtitle}</p>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-[11px] font-mono text-slate-400 bg-slate-800/70 px-2.5 py-1 rounded-md border border-slate-700/60 inline-block">
              DNS: {dnsHost}
            </span>
          </div>
        </div>

        {/* Criteria Checklist */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-800/60">
          {criteria.map((item, idx) => {
            const isInfoBlue = item.variant === 'info-blue';
            const isInfoYellow = item.variant === 'info-yellow';
            const cardStyle = isInfoBlue
              ? 'bg-blue-950/30 border-blue-700/50 text-blue-200'
              : isInfoYellow
              ? 'bg-yellow-950/25 border-yellow-700/50 text-yellow-200'
              : item.passed
              ? 'bg-emerald-950/30 border-emerald-800/40 text-emerald-200'
              : 'bg-red-950/30 border-red-800/40 text-red-200';

            return (
              <div
                key={idx}
                className={`flex items-start gap-2 p-2 rounded-lg text-xs border ${cardStyle}`}
              >
                {isInfoBlue ? (
                  <Check className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" strokeWidth={3} />
                ) : isInfoYellow ? (
                  <Info className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                ) : item.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-medium">{item.label}</span>
                  {item.note && (
                    <p className={`text-[11px] mt-0.5 ${item.noteClassName || 'opacity-80'}`}>
                      {item.note}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        {/* Raw DNS Record Display */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Published DNS TXT Record
            </span>
            {rawRecord && (
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
          </div>

          {rawRecord ? (
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs text-slate-200 break-all select-all shadow-inner">
              {rawRecord}
            </div>
          ) : (
            <div className="p-3 bg-red-950/20 rounded-xl border border-red-900/40 text-xs text-red-400 italic">
              No TXT record found at {dnsHost}.
            </div>
          )}
        </div>

        {children}

        {/* Issues List (Red Highlights) */}
        {issues.length > 0 && (
          <div className="p-4 rounded-xl bg-red-950/30 border border-red-800/60">
            <h4 className="text-xs font-bold text-red-300 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              Identified Disqualifications / Issues ({issues.length})
            </h4>
            <ul className="space-y-1.5 text-xs sm:text-sm text-red-200 list-disc list-inside">
              {issues.map((issue, idx) => (
                <li key={idx} className="leading-relaxed">
                  <span className="text-red-100 font-medium">{issue}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Action Button (e.g. Inspect Logo in SVG Validator) */}
        {actionButton && (
          <div className="pt-2">
            <button
              onClick={actionButton.onClick}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md shadow-blue-600/20 transition-all cursor-pointer"
            >
              <span>{actionButton.label}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step-by-Step Resolution Guide (Expandable) */}
        {guides.length > 0 && (
          <StepByStepGuide
            title={`Step-by-Step Fix Guide for ${title}`}
            guides={guides}
            defaultOpen={status === 'fail'}
          />
        )}
      </div>
    </div>
  );
};
