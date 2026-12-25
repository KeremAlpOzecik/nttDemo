import { ChevronRight, History, Mic, Sparkles, Type } from 'lucide-react';
import { motion } from 'framer-motion';
import type { RevisionVersion } from '../types/studio';

interface VersionTimelineProps {
  versions: RevisionVersion[];
  activeVersionId: string;
  onSelectVersion: (versionId: string) => void;
}

export function VersionTimeline({
  versions,
  activeVersionId,
  onSelectVersion,
}: VersionTimelineProps) {
  return (
    <div className="shrink-0 px-3 py-2 border-b border-slate-800/70 bg-slate-950/60 flex items-center gap-2 overflow-hidden">
      <div className="shrink-0 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 pr-2 border-r border-slate-800/80">
        <History className="w-3 h-3 text-indigo-400" />
        <span>Sürümler</span>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 flex-1">
        {versions.map((ver, idx) => {
          const isActive = ver.id === activeVersionId;
          const SourceIcon =
            ver.source === 'voice' ? Mic : ver.source === 'preset' ? Sparkles : Type;

          return (
            <div key={ver.id} className="flex items-center gap-1 shrink-0">
              {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-700 shrink-0" />}
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onSelectVersion(ver.id)}
                title={ver.summary}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                  isActive
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50 shadow-sm shadow-indigo-500/15'
                    : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <SourceIcon
                  className={`w-2.5 h-2.5 shrink-0 ${
                    isActive
                      ? ver.source === 'voice'
                        ? 'text-cyan-300'
                        : 'text-indigo-300'
                      : 'text-slate-500'
                  }`}
                />
                <span className="font-mono text-[10px] opacity-80">v{ver.versionNumber}</span>
                <span className="max-w-[115px] truncate">{ver.label}</span>
              </motion.button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
