import { Plus, Settings, Trash2, X } from 'lucide-react';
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
  onOpenSettings?: () => void;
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
  onOpenSettings,
  presets,
}: SidebarProps) {
  const handleSelectProject = (id: string) => {
    onSelectProject(id);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onClose();
    }
  };

  const handleSelectPreset = (preset: PresetCatalogEntry) => {
    onCreateNewProject(preset);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onClose();
    }
  };

  const handleNewPoc = () => {
    onOpenNewPoc();
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onClose();
    }
  };

  const innerContent = (
    <div className="w-full h-full flex flex-col">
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
          onClick={handleNewPoc}
          className="w-full h-9 md:h-8 px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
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
              onClick={() => handleSelectProject(proj.id)}
              className={`group rounded-lg px-2.5 py-2.5 md:py-2 flex items-center justify-between gap-2 transition cursor-pointer ${
                isActive
                  ? 'bg-white/[0.09] text-zinc-100'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-medium truncate">{proj.clientName}</span>
                  {proj.syncedToFirebase && (
                    <span
                      title="Ortak Firebase bulutunda kayıtlı"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                    />
                  )}
                </div>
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
                  className="md:opacity-0 md:group-hover:opacity-100 p-1 rounded text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                  title="Sil"
                >
                  <Trash2 className="w-3.5 h-3.5 md:w-3 md:h-3" />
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
            onClick={() => handleSelectPreset(preset)}
            className="w-full text-left rounded-lg px-2.5 py-2.5 md:py-2 text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition cursor-pointer"
          >
            <div className="text-xs font-medium truncate">{preset.title}</div>
            <div className="text-[10.5px] text-zinc-600 truncate">{preset.sector}</div>
          </button>
        ))}
      </div>

      {onOpenSettings && (
        <div className="shrink-0 p-2.5 border-t border-white/[0.06] pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="w-full h-9 md:h-8 px-2.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] text-xs font-medium flex items-center gap-2 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Ayarlar &amp; Firebase</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <AnimatePresence initial={false}>
      {open && (
        <>
          {/* Mobile backdrop (< md) */}
          <motion.div
            key="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[1px] md:hidden"
          />

          {/* Mobile fixed overlay drawer (< md) */}
          <motion.aside
            key="sidebar-mobile"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 left-0 z-50 w-[84vw] max-w-[300px] bg-[#0e0e10] border-r border-white/[0.1] shadow-2xl shadow-black/80 flex flex-col md:hidden"
          >
            {innerContent}
          </motion.aside>

          {/* Desktop inline collapsible sidebar (>= md) */}
          <motion.aside
            key="sidebar-desktop"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 248, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="hidden md:flex shrink-0 h-full overflow-hidden bg-[#0e0e10] border-r border-white/[0.08] flex-col"
          >
            <div className="w-[248px] h-full">{innerContent}</div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
