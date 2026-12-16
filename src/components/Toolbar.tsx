import { useState, useRef, useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Eye,
  EyeOff,
  Menu,
  Network,
  Download,
  Upload,
} from 'lucide-react';

interface ToolbarProps {
  canEdit: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitToScreen: () => void;
  hideSpouses: boolean;
  onToggleHideSpouses: () => void;
  layoutSpacingMode: 'normal' | 'compact';
  onToggleLayoutSpacing: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
}

export default function Toolbar(props: ToolbarProps) {
  const {
    canEdit,
    onZoomIn,
    onZoomOut,
    onFitToScreen,
    hideSpouses,
    onToggleHideSpouses,
    layoutSpacingMode,
    onToggleLayoutSpacing,
    onExport,
    onImport,
  } = props;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const btnClass =
    'w-10 h-10 rounded-xl bg-white/90 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-300 border border-slate-200/90 dark:border-transparent shadow-sm dark:shadow-none flex items-center justify-center transition-colors';

  return (
    <div className="absolute bottom-4 left-4 z-30 flex flex-col gap-2">
      <button onClick={onZoomIn} className={btnClass} title="Zoom In">
        <ZoomIn className="w-4 h-4" />
      </button>
      <button onClick={onZoomOut} className={btnClass} title="Zoom Out">
        <ZoomOut className="w-4 h-4" />
      </button>
      <button onClick={onFitToScreen} className={btnClass} title="Fit to Screen">
        <Maximize2 className="w-4 h-4" />
      </button>
      <button
        onClick={onToggleHideSpouses}
        className={`${btnClass} ${hideSpouses ? '!bg-sky-500/15 dark:!bg-sky-500/20 !text-sky-600 dark:!text-sky-300 !border-sky-500/40' : ''}`}
        title={hideSpouses ? 'Show Spouses' : 'Hide Spouses'}
      >
        {hideSpouses ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>

      <div ref={menuRef} className="relative">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className={btnClass}
          title="Options"
        >
          <Menu className="w-4 h-4" />
        </button>
        {menuOpen && (
          <div className="absolute bottom-0 left-full ml-2 glass-panel-light rounded-xl shadow-2xl py-2 w-56 animate-fade-in">
            <button
              onClick={() => onToggleLayoutSpacing()}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
            >
              <Network className="w-4 h-4 text-cyan-500 dark:text-cyan-400" />
              {layoutSpacingMode === 'compact' ? 'Normal Spacing' : 'Compact Spacing'}
            </button>
            <div className="h-px bg-slate-200 dark:bg-slate-700 my-1" />
            <button
              onClick={() => { onExport(); setMenuOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
            >
              <Download className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              Export Tree (JSON)
            </button>
            {canEdit && (
              <button
                onClick={() => { fileInputRef.current?.click(); setMenuOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
              >
                <Upload className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                Import Tree (JSON)
              </button>
            )}
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImport(file);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
