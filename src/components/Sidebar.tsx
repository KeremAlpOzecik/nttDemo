import {
  Briefcase,
  Cloud,
  FolderPlus,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ProjectSession } from '../types/studio';
import type { PresetCatalogEntry } from '../services/geminiClient';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectSession[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateNewProject: (preset?: PresetCatalogEntry) => void;
  onDeleteProject: (id: string) => void;
  presets: PresetCatalogEntry[];
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function Sidebar({
  open,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateNewProject,
  onDeleteProject,
  presets,
}: SidebarProps) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 272, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="shrink-0 h-full overflow-hidden glass-panel border-r border-slate-800/80 border-y-0 border-l-0 flex flex-col"
        >
          <div className="w-[272px] h-full flex flex-col">
            {/* Top Header */}
            <div className="px-4 py-3.5 border-b border-slate-800/70 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Briefcase className="w-3.5 h-3.5 text-cyan-400" />
                Müşteri Projeleri
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800/70 transition cursor-pointer"
                title="Paneli kapat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Create New CTA */}
            <div className="p-3 border-b border-slate-800/60">
              <button
                type="button"
                onClick={() => onCreateNewProject()}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600/90 to-cyan-600/85 hover:from-indigo-500 hover:to-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni Müşteri Projesi
              </button>
            </div>

            {/* Projects List */}
            <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-1.5">
              <div className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Kayıtlı Oturumlar ({projects.length})
              </div>
              {projects.map((proj) => {
                const isActive = proj.id === activeProjectId;
                const versionCount = proj.versions.length;
                return (
                  <div
                    key={proj.id}
                    onClick={() => onSelectProject(proj.id)}
                    className={`group relative rounded-xl p-2.5 border transition cursor-pointer ${
                      isActive
                        ? 'bg-indigo-500/15 border-indigo-500/45 shadow-sm shadow-indigo-500/10'
                        : 'bg-slate-900/40 border-slate-800/60 hover:bg-slate-800/50 hover:border-slate-700/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-xs font-semibold truncate ${
                              isActive ? 'text-white' : 'text-slate-200'
                            }`}
                          >
                            {proj.clientName}
                          </span>
                          {proj.syncedToFirebase && (
                            <span title="Firebase bulut ile senkronize">
                              <Cloud className="w-3 h-3 text-cyan-400 shrink-0" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {proj.projectName}
                        </div>
                      </div>

                      {projects.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteProject(proj.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                          title="Projeyi sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px]">
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700/50 truncate max-w-[140px]">
                        {proj.sector}
                      </span>
                      <span className="flex items-center gap-1 text-slate-500 shrink-0">
                        <Layers className="w-2.5 h-2.5" />
                        v{versionCount}
                      </span>
                    </div>
                    <div className="mt-1 text-[9.5px] text-slate-600">
                      {formatShortDate(proj.updatedAt)}
                    </div>
                  </div>
                );
              })}

              {/* Ready Sector Templates */}
              <div className="pt-4 mt-3 border-t border-slate-800/70">
                <div className="px-1.5 pb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  Hazır Sektör Şablonları
                </div>
                <div className="space-y-1.5">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onCreateNewProject(preset)}
                      className="w-full text-left rounded-xl p-2.5 bg-slate-900/45 border border-slate-800/70 hover:border-cyan-500/40 hover:bg-slate-800/60 transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-200 group-hover:text-cyan-200 truncate">
                          {preset.title}
                        </span>
                        <FolderPlus className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0" />
                      </div>
                      <div className="text-[10px] text-cyan-400/80 mt-0.5">{preset.sector}</div>
                      <div className="text-[10px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                        {preset.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 border-t border-slate-800/70 text-[10px] text-slate-500 flex items-center justify-between">
              <span>Otomatik Kayıt Aktif</span>
              <span className="text-emerald-400/90 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Hazır
              </span>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
