import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppBlueprint,
  ChatMessage,
  ProjectSession,
  RevisionVersion,
  StudioSettings,
  ViewMode,
} from './types/studio';
import { PreviewStage } from './components/preview/PreviewStage';
import { PIPE_SALES_BLUEPRINT, PRESET_BLUEPRINTS } from './templates/presets';
import { HeaderBar } from './components/HeaderBar';
import { Sidebar } from './components/Sidebar';
import { ChatPanel } from './components/ChatPanel';
import { SettingsModal } from './components/SettingsModal';
import { ExportModal } from './components/ExportModal';
import { generateBlueprintRevision, type PresetCatalogEntry } from './services/geminiClient';
import {
  invokeGetDefaultExportDir,
  invokeLoadStudioData,
  invokeSaveStudioData,
} from './services/tauriBridge';
import {
  deleteProjectFromFirebase,
  subscribeProjectsFromFirebase,
  syncProjectToFirebase,
} from './services/firebaseService';

const STORAGE_PROJECTS_KEY = 'projects_v1';
const STORAGE_SETTINGS_KEY = 'settings_v1';

const DEFAULT_SETTINGS: StudioSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  firebaseConfig: null,
  defaultExportDir: 'C:\\PitchForgeExports',
  companyName: 'PitchForge Studio',
};

function createUid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function buildProjectFromBlueprint(
  blueprint: AppBlueprint,
  options?: { id?: string; welcomeText?: string }
): ProjectSession {
  const now = new Date().toISOString();
  const cloned = JSON.parse(JSON.stringify(blueprint)) as AppBlueprint;
  const v1Id = createUid('ver');
  const v1: RevisionVersion = {
    id: v1Id,
    versionNumber: 1,
    label: 'İlk Taslak',
    summary: `${cloned.clientName} için ${cloned.sector} başlangıç prototipi oluşturuldu.`,
    changeTags: ['Hazır Şablon', cloned.sector],
    createdAt: now,
    source: 'preset',
    blueprint: cloned,
  };

  const welcome: ChatMessage = {
    id: createUid('msg'),
    role: 'assistant',
    content:
      options?.welcomeText ??
      `**${cloned.clientName}** için canlı **${cloned.appName}** prototipi hazır. Müşteri toplantısında istediğiniz değişikliği yazarak veya mikrofonla söyleyerek anında uygulayabilirsiniz.\n\nÖrnek: *"Lacivert kurumsal tema yap"*, *"Grafikleri sütun yap"* veya *"Vade takibi ekle"*.`,
    createdAt: now,
    versionId: v1Id,
    changeTags: ['İlk Taslak', 'Canlı Önizleme'],
  };

  return {
    id: options?.id ?? createUid('proj'),
    clientName: cloned.clientName,
    projectName: cloned.appName,
    sector: cloned.sector,
    createdAt: now,
    updatedAt: now,
    versions: [v1],
    activeVersionId: v1Id,
    messages: [welcome],
    syncedToFirebase: false,
  };
}

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [projects, setProjects] = useState<ProjectSession[]>(() => [
    buildProjectFromBlueprint(PIPE_SALES_BLUEPRINT, { id: 'proj_anadolu_boru_flagship' }),
  ]);
  const [activeProjectId, setActiveProjectId] = useState<string>('proj_anadolu_boru_flagship');
  const [viewMode, setViewMode] = useState<ViewMode>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [firebaseStatus, setFirebaseStatus] = useState<'connected' | 'local' | 'syncing'>('local');
  const hydratedRef = useRef(false);

  const presets: PresetCatalogEntry[] = PRESET_BLUEPRINTS;

  // Hydrate settings & projects on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const [rawSettings, rawProjects, defaultDir] = await Promise.all([
        invokeLoadStudioData(STORAGE_SETTINGS_KEY),
        invokeLoadStudioData(STORAGE_PROJECTS_KEY),
        invokeGetDefaultExportDir(),
      ]);

      if (!active) return;

      if (rawSettings) {
        try {
          const parsed = JSON.parse(rawSettings) as Partial<StudioSettings>;
          setSettings({
            ...DEFAULT_SETTINGS,
            ...parsed,
            defaultExportDir: parsed.defaultExportDir || defaultDir,
          });
        } catch {
          setSettings((prev) => ({ ...prev, defaultExportDir: defaultDir }));
        }
      } else if (defaultDir) {
        setSettings((prev) => ({ ...prev, defaultExportDir: defaultDir }));
      }

      if (rawProjects) {
        try {
          const parsed = JSON.parse(rawProjects) as ProjectSession[];
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.versions?.length > 0) {
            setProjects(parsed);
            setActiveProjectId(parsed[0].id);
          }
        } catch {
          // Keep default flagship project
        }
      }

      hydratedRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist projects locally whenever updated (after hydration)
  useEffect(() => {
    if (!hydratedRef.current) return;
    void invokeSaveStudioData(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
  }, [projects]);

  // Persist settings locally
  useEffect(() => {
    if (!hydratedRef.current) return;
    void invokeSaveStudioData(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  // Real-time Firebase subscription when configured
  useEffect(() => {
    if (!settings.firebaseConfig) {
      setFirebaseStatus('local');
      return;
    }

    setFirebaseStatus('syncing');
    const unsub = subscribeProjectsFromFirebase(
      settings.firebaseConfig,
      (remoteProjects) => {
        setFirebaseStatus('connected');
        setProjects((prev) => {
          const byId = new Map<string, ProjectSession>();
          prev.forEach((p) => byId.set(p.id, p));
          remoteProjects.forEach((rp) => {
            const local = byId.get(rp.id);
            if (!local || (rp.updatedAt || '') > (local.updatedAt || '')) {
              byId.set(rp.id, rp);
            }
          });
          return Array.from(byId.values()).sort((a, b) =>
            (b.updatedAt || '').localeCompare(a.updatedAt || '')
          );
        });
      },
      () => {
        setFirebaseStatus('local');
      }
    );

    const timer = window.setTimeout(() => {
      setFirebaseStatus((cur) => (cur === 'syncing' ? 'connected' : cur));
    }, 1500);

    return () => {
      window.clearTimeout(timer);
      unsub?.();
    };
  }, [settings.firebaseConfig]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0]!,
    [projects, activeProjectId]
  );

  const activeVersion = useMemo(
    () =>
      activeProject.versions.find((v) => v.id === activeProject.activeVersionId) ??
      activeProject.versions[activeProject.versions.length - 1]!,
    [activeProject]
  );

  const activeBlueprint = activeVersion.blueprint;
  const isLiveGemini = Boolean(settings.geminiApiKey.trim());

  const persistProjectCloud = useCallback(
    async (project: ProjectSession) => {
      if (!settings.firebaseConfig) return;
      setFirebaseStatus('syncing');
      const ok = await syncProjectToFirebase(settings.firebaseConfig, project);
      setFirebaseStatus(ok ? 'connected' : 'local');
      if (ok && !project.syncedToFirebase) {
        setProjects((prev) =>
          prev.map((p) => (p.id === project.id ? { ...p, syncedToFirebase: true } : p))
        );
      }
    },
    [settings.firebaseConfig]
  );

  const handleSaveSettings = useCallback(
    (next: StudioSettings) => {
      setSettings(next);
      void invokeSaveStudioData(STORAGE_SETTINGS_KEY, JSON.stringify(next));
      if (next.firebaseConfig) {
        void syncProjectToFirebase(next.firebaseConfig, activeProject);
      }
    },
    [activeProject]
  );

  const handleCreateNewProject = useCallback(
    (preset?: PresetCatalogEntry) => {
      const chosenBlueprint = preset?.blueprint ?? PIPE_SALES_BLUEPRINT;
      const newProj = buildProjectFromBlueprint(chosenBlueprint);
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      void persistProjectCloud(newProj);
    },
    [persistProjectCloud]
  );

  const handleDeleteProject = useCallback(
    (id: string) => {
      setProjects((prev) => {
        if (prev.length <= 1) return prev;
        const filtered = prev.filter((p) => p.id !== id);
        if (id === activeProjectId && filtered[0]) {
          setActiveProjectId(filtered[0].id);
        }
        return filtered;
      });
      if (settings.firebaseConfig) {
        void deleteProjectFromFirebase(settings.firebaseConfig, id);
      }
    },
    [activeProjectId, settings.firebaseConfig]
  );

  const handleSelectVersion = useCallback(
    (versionId: string) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...p, activeVersionId: versionId, updatedAt: new Date().toISOString() }
            : p
        )
      );
    },
    [activeProject.id]
  );

  const runRevision = useCallback(
    async (payload: {
      text: string;
      inputType: 'text' | 'voice';
      audioBase64?: string;
      audioMimeType?: string;
      durationSec?: number;
    }) => {
      if (isGenerating) return;

      const projectId = activeProject.id;
      const now = new Date().toISOString();
      const userMsgId = createUid('msg');

      const userMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content:
          payload.text.trim() ||
          `Sesli revizyon kaydı (${payload.durationSec ?? 1} sn)`,
        createdAt: now,
        inputType: payload.inputType,
        transcript: payload.inputType === 'voice' ? payload.text.trim() || undefined : undefined,
      };

      // Optimistically append user message
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, messages: [...p.messages, userMsg], updatedAt: now }
            : p
        )
      );

      setIsGenerating(true);

      try {
        const result = await generateBlueprintRevision({
          prompt: payload.text,
          currentBlueprint: activeBlueprint,
          history: activeProject.messages,
          apiKey: settings.geminiApiKey,
          model: settings.geminiModel,
          presets,
          audioBase64: payload.audioBase64,
          audioMimeType: payload.audioMimeType,
        });

        const nextVerNum =
          activeProject.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
        const newVerId = createUid('ver');
        const finishedAt = new Date().toISOString();

        const newVersion: RevisionVersion = {
          id: newVerId,
          versionNumber: nextVerNum,
          label: result.versionLabel,
          summary: result.assistantMessage,
          changeTags: result.changeTags,
          createdAt: finishedAt,
          source: payload.inputType,
          blueprint: result.blueprint,
        };

        const assistantMsg: ChatMessage = {
          id: createUid('msg'),
          role: 'assistant',
          content: result.assistantMessage,
          createdAt: finishedAt,
          versionId: newVerId,
          changeTags: result.changeTags,
        };

        const patchedMessages = activeProject.messages
          .concat(userMsg)
          .map((m) =>
            m.id === userMsgId && result.transcript
              ? {
                  ...m,
                  transcript: result.transcript,
                  content: payload.text.trim() || result.transcript,
                }
              : m
          );

        const nextProjectSnapshot: ProjectSession = {
          ...activeProject,
          clientName: result.blueprint.clientName,
          projectName: result.blueprint.appName,
          sector: result.blueprint.sector,
          updatedAt: finishedAt,
          versions: [...activeProject.versions, newVersion],
          activeVersionId: newVerId,
          messages: [...patchedMessages, assistantMsg],
        };

        setProjects((prev) =>
          prev.map((p) => {
            if (p.id !== projectId) return p;
            const prevPatched = p.messages.map((m) =>
              m.id === userMsgId && result.transcript
                ? {
                    ...m,
                    transcript: result.transcript,
                    content: payload.text.trim() || result.transcript,
                  }
                : m
            );
            return {
              ...p,
              clientName: result.blueprint.clientName,
              projectName: result.blueprint.appName,
              sector: result.blueprint.sector,
              updatedAt: finishedAt,
              versions: [...p.versions, newVersion],
              activeVersionId: newVerId,
              messages: [...prevPatched, assistantMsg],
            };
          })
        );

        void persistProjectCloud(nextProjectSnapshot);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu.';
        const errorBubble: ChatMessage = {
          id: createUid('msg'),
          role: 'assistant',
          content: `Revizyon uygulanamadı: ${errMsg}`,
          createdAt: new Date().toISOString(),
          isError: true,
        };
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? { ...p, messages: [...p.messages, errorBubble], updatedAt: new Date().toISOString() }
              : p
          )
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [
      activeBlueprint,
      activeProject.id,
      activeProject.messages,
      activeProject.versions,
      isGenerating,
      persistProjectCloud,
      presets,
      settings.geminiApiKey,
      settings.geminiModel,
    ]
  );

  const handleSendText = useCallback(
    (text: string) => {
      void runRevision({ text, inputType: 'text' });
    },
    [runRevision]
  );

  const handleSendVoice = useCallback(
    (audioBase64: string, mimeType: string, transcript: string, durationSec: number) => {
      void runRevision({
        text: transcript,
        inputType: 'voice',
        audioBase64,
        audioMimeType: mimeType,
        durationSec,
      });
    },
    [runRevision]
  );

  const handleSelfHealError = useCallback(
    (errorMsg: string) => {
      void runRevision({
        text: `Önizleme ekranında hata tespit edildi (${errorMsg.slice(0, 120)}). Lütfen hatayı düzelt ve kararlı blueprint görünümüne dön.`,
        inputType: 'text',
      });
    },
    [runRevision]
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden studio-canvas text-slate-100">
      {/* Top Executive Header */}
      <HeaderBar
        clientName={activeProject.clientName}
        projectName={activeProject.projectName}
        sector={activeProject.sector}
        activeVersionLabel={activeVersion.label}
        activeVersionNumber={activeVersion.versionNumber}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((s) => !s)}
        isLiveGemini={isLiveGemini}
        firebaseStatus={firebaseStatus}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        isGenerating={isGenerating}
      />

      {/* Main Studio Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Left Collapsible Client Projects Sidebar */}
        {!isFullscreen && (
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            projects={projects}
            activeProjectId={activeProject.id}
            onSelectProject={(id) => {
              setActiveProjectId(id);
            }}
            onCreateNewProject={handleCreateNewProject}
            onDeleteProject={handleDeleteProject}
            presets={presets}
          />
        )}

        {/* Chat Command Center */}
        {!isFullscreen && (
          <div className="w-[360px] lg:w-[400px] xl:w-[430px] shrink-0 h-full min-h-0 flex flex-col">
            <ChatPanel
              messages={activeProject.messages}
              versions={activeProject.versions}
              activeVersionId={activeProject.activeVersionId}
              isGenerating={isGenerating}
              isLiveGemini={isLiveGemini}
              onSendText={handleSendText}
              onSendVoice={handleSendVoice}
              onSelectVersion={handleSelectVersion}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          </div>
        )}

        {/* Live Interactive Preview Stage */}
        <main className="flex-1 min-w-0 h-full min-h-0 relative stage-grid overflow-hidden flex flex-col">
          <PreviewStage
            blueprint={activeBlueprint}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((f) => !f)}
            isGenerating={isGenerating}
            onSelfHealError={handleSelfHealError}
            onQuickApproveExport={() => setExportOpen(true)}
          />
        </main>
      </div>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        firebaseStatus={firebaseStatus}
      />

      {/* Production Export Modal */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        blueprint={activeBlueprint}
        firebaseConfig={settings.firebaseConfig}
        defaultExportDir={settings.defaultExportDir}
      />
    </div>
  );
}
