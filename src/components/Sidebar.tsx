import { Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ProjectSession } from '../types/studio';
import type { PresetCatalogEntry } from '../services/geminiClient';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectSession[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onOpenNewPoc: () => void;
  onCreateNewProject: (preset?: PresetCatalogEntry) => void;
  onDeleteProject: (id: string) => void;
  presets: PresetCatalogEntry[];
}

export function Sidebar({
  open,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onOpenNewPoc,
  onCreateNewProject,
  onDeleteProject,
  presets,
}: SidebarProps) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 248, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="shrink-0 h-full overflow-hidden bg-[#0e0e10] border-r border-white/[0.08] flex flex-col"
        >
          <div className="w-[248px] h-full flex flex-col">
            <div className="px-3.5 py-2.5 border-b border-white/[0.06] flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-400">Projeler</span>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2.5">
              <button
                type="button"
                onClick={onOpenNewPoc}
                className="w-full h-8 px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni Tasarım
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
              {projects.map((proj) => {
                const isActive = proj.id === activeProjectId;
                return (
                  <div
                    key={proj.id}
                    onClick={() => onSelectProject(proj.id)}
                    className={`group rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 transition cursor-pointer ${
                      isActive
                        ? 'bg-white/[0.09] text-zinc-100'
                        : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{proj.clientName}</div>
                      <div className="text-[10.5px] text-zinc-500 truncate tabular-nums">
                        {proj.sector} · v{proj.versions.length}
                      </div>
                    </div>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(proj.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                        title="Sil"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}

              <div className="pt-4 px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                Şablonlar
              </div>
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onCreateNewProject(preset)}
                  className="w-full text-left rounded-lg px-2.5 py-2 text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition cursor-pointer"
                >
                  <div className="text-xs font-medium truncate">{preset.title}</div>
                  <div className="text-[10.5px] text-zinc-600 truncate">{preset.sector}</div>
                </button>
              ))}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
