import React, { useState } from 'react';
import { Eye, ZoomIn, ZoomOut, Maximize2, Shield, CircleDot, Sun, Moon } from 'lucide-react';

interface SvgPreviewProps {
  svgSource: string;
  isSquare: boolean;
  viewBox?: string;
  title?: string;
}

export const SvgPreview: React.FC<SvgPreviewProps> = ({
  svgSource,
  isSquare,
  viewBox,
  title,
}) => {
  const [bgMode, setBgMode] = useState<'checkered' | 'white' | 'dark'>('checkered');
  const [simulateCircle, setSimulateCircle] = useState(false);
  const [zoom, setZoom] = useState<number>(1);

  // Sanitized SVG for safe rendering in preview
  // Strip out any scripts just in case before injection
  const safeSvg = React.useMemo(() => {
    return svgSource
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/on\w+="[^"]*"/gi, '');
  }, [svgSource]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-xl flex flex-col">
      {/* Top Preview Toolbar */}
      <div className="p-3 sm:p-4 bg-slate-800/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-blue-400" />
          <span className="font-bold text-white">Visual Preview</span>
          {title && (
            <span className="text-slate-400 text-[11px] truncate max-w-[150px]">
              ("{title}")
            </span>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Background Toggle */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => setBgMode('checkered')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                bgMode === 'checkered'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Checkered
            </button>
            <button
              onClick={() => setBgMode('white')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                bgMode === 'white'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              White
            </button>
            <button
              onClick={() => setBgMode('dark')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                bgMode === 'dark'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Dark
            </button>
          </div>

          {/* Circle Clipping Simulation Toggle */}
          <button
            onClick={() => setSimulateCircle(!simulateCircle)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all ${
              simulateCircle
                ? 'bg-indigo-950 text-indigo-300 border-indigo-700 shadow-sm shadow-indigo-900/30'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5 text-indigo-400" />
            <span>Circular Avatar Crop</span>
          </button>

          {/* Zoom controls */}
          <div className="flex items-center bg-slate-950 px-1 py-0.5 rounded-lg border border-slate-800 text-slate-400">
            <button
              onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
              className="p-1 hover:text-white"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono px-1">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom(Math.min(3, zoom + 0.25))}
              className="p-1 hover:text-white"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1)}
              className="p-1 hover:text-white ml-0.5"
              title="Reset Zoom"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        className={`relative flex items-center justify-center min-h-[300px] p-6 sm:p-10 overflow-hidden transition-colors ${
          bgMode === 'white'
            ? 'bg-white'
            : bgMode === 'dark'
            ? 'bg-slate-950'
            : 'bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px] bg-slate-950'
        }`}
      >
        <div
          style={{ transform: `scale(${zoom})` }}
          className={`relative transition-transform duration-150 flex items-center justify-center ${
            simulateCircle ? 'rounded-full overflow-hidden shadow-2xl ring-4 ring-indigo-500/50' : 'rounded-xl shadow-lg'
          }`}
        >
          {/* Simulated circle border guide when toggle is active */}
          <div
            className="w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center p-2 [&>svg]:w-full [&>svg]:h-full [&>svg]:max-w-full [&>svg]:max-h-full"
            dangerouslySetInnerHTML={{ __html: safeSvg }}
          />
        </div>
      </div>

      {/* Bottom Info Bar */}
      <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span>viewBox: <span className="text-slate-200 font-mono">{viewBox || 'None'}</span></span>
          <span>Aspect Ratio: <span className={`font-mono ${isSquare ? 'text-emerald-400' : 'text-red-400'}`}>{isSquare ? '1:1 (Square)' : 'Non-Square'}</span></span>
        </div>
        <div>
          {simulateCircle ? (
            <span className="text-indigo-400">
              Simulating Gmail / Apple Mail circular inbox avatar clipping
            </span>
          ) : (
            <span className="text-slate-500">
              Toggle "Circular Avatar Crop" above to preview inbox clipping
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
