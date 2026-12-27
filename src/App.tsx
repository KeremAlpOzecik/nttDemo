import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, MessageSquare, SlidersHorizontal } from 'lucide-react';
import type {
  AppBlueprint,
  ChatMessage,
  DesignOverrides,
  ProjectSession,
  ReferenceImage,
  RevisionVersion,
  StudioSettings,
  ThinkingLevel,
  ViewMode,
} from './types/studio';
import { PreviewStage } from './components/preview/PreviewStage';
import {
  CONSUMER_COFFEE_BLUEPRINT,
  DEFAULT_POC_BLUEPRINT,
  FIELD_SERVICE_BLUEPRINT,
  PRESET_BLUEPRINTS,
  SAP_PORTAL_BLUEPRINT,
} from './templates/presets';
import { HeaderBar } from './components/HeaderBar';
import { Sidebar } from './components/Sidebar';
import { ChatPanel } from './components/ChatPanel';
import { DesignPanel } from './components/DesignPanel';
import { SettingsModal } from './components/SettingsModal';
import { ExportModal } from './components/ExportModal';
import {
  buildThemedPocBlueprint,
  NewPocModal,
  type NewPocSpec,
} from './components/NewPocModal';
import { generateBlueprintRevision, type PresetCatalogEntry } from './services/geminiClient';
import {
  DEFAULT_GEMINI_MODEL,
  invokeGetDefaultExportDir,
  invokeGetGeminiStatus,
  invokeLoadStudioData,
  invokeSaveStudioData,
} from './services/tauriBridge';
import {
  deleteProjectFromFirebase,
  getEnvFirebaseConfig,
  subscribeProjectsFromFirebase,
  syncProjectToFirebase,
} from './services/firebaseService';

const STORAGE_PROJECTS_KEY = 'projects_v2';
const STORAGE_SETTINGS_KEY = 'settings_v1';

const DEFAULT_SETTINGS: StudioSettings = {
  geminiApiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  thinkingLevel: 'MEDIUM',
  firebaseConfig: null,
  defaultExportDir: 'C:\\PitchForgeExports',
  companyName: 'DesigNTT',
};

const EMPTY_OVERRIDES: DesignOverrides = {
  themeMode: 'default',
  radiusPx: null,
  fontFamily: 'system',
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
    summary: `${cloned.clientName} başlangıç prototipi`,
    changeTags: [],
    createdAt: now,
    source: 'preset',
    blueprint: cloned,
  };

  const welcome: ChatMessage = {
    id: createUid('msg'),
    role: 'assistant',
    content: options?.welcomeText ?? 'Hazır. Neyi değiştirelim?',
    createdAt: now,
    versionId: v1Id,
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

function createInitialFlagshipProjects(): ProjectSession[] {
  return [
    buildProjectFromBlueprint(SAP_PORTAL_BLUEPRINT, { id: 'poc_sap_b2b_portal' }),
    buildProjectFromBlueprint(FIELD_SERVICE_BLUEPRINT, { id: 'poc_bosch_field_service' }),
    buildProjectFromBlueprint(CONSUMER_COFFEE_BLUEPRINT, { id: 'poc_gloria_jeans_mobile' }),
  ];
}

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [hasServerKey, setHasServerKey] = useState(false);
  const [projects, setProjects] = useState<ProjectSession[]>(createInitialFlagshipProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>('poc_sap_b2b_portal');
  const [viewMode, setViewMode] = useState<ViewMode>(
    SAP_PORTAL_BLUEPRINT.recommendedView ?? 'desktop'
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [designPanelOpen, setDesignPanelOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'preview' | 'chat' | 'design'>('preview');
  const [showCode, setShowCode] = useState(false);
  const [designOverrides, setDesignOverrides] = useState<DesignOverrides>(EMPTY_OVERRIDES);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [newPocOpen, setNewPocOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingStatus, setGeneratingStatus] = useState('');
  const [firebaseStatus, setFirebaseStatus] = useState<'connected' | 'local' | 'syncing'>('local');
  const hydratedRef = useRef(false);

  const presets: PresetCatalogEntry[] = PRESET_BLUEPRINTS;

  useEffect(() => {
    let active = true;
    (async () => {
      const [rawSettings, rawProjects, defaultDir, geminiStatus] = await Promise.all([
        invokeLoadStudioData(STORAGE_SETTINGS_KEY),
        invokeLoadStudioData(STORAGE_PROJECTS_KEY),
        invokeGetDefaultExportDir(),
        invokeGetGeminiStatus(),
      ]);

      if (!active) return;

      setHasServerKey(geminiStatus.hasServerKey);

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
            const firstVer =
              parsed[0].versions.find((v) => v.id === parsed[0].activeVersionId) ??
              parsed[0].versions[parsed[0].versions.length - 1];
            if (firstVer?.blueprint.recommendedView) {
              setViewMode(firstVer.blueprint.recommendedView);
            }
          }
        } catch {
          // Keep 3 flagship enterprise POCs
        }
      }

      hydratedRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    void invokeSaveStudioData(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    void invokeSaveStudioData(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  const effectiveFirebaseConfig = useMemo(
    () => settings.firebaseConfig ?? getEnvFirebaseConfig(),
    [settings.firebaseConfig]
  );

  useEffect(() => {
    if (!effectiveFirebaseConfig) {
      setFirebaseStatus('local');
      return;
    }

    setFirebaseStatus('syncing');
    const unsub = subscribeProjectsFromFirebase(
      effectiveFirebaseConfig,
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
  }, [effectiveFirebaseConfig]);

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
  const isLiveGemini = Boolean(settings.geminiApiKey.trim() || hasServerKey);
  const hasActiveOverrides = Boolean(
    designOverrides.primary ||
      (designOverrides.themeMode && designOverrides.themeMode !== 'default') ||
      (designOverrides.radiusPx !== null && designOverrides.radiusPx !== undefined) ||
      (designOverrides.fontFamily && designOverrides.fontFamily !== 'system')
  );

  const persistProjectCloud = useCallback(
    async (project: ProjectSession) => {
      if (!effectiveFirebaseConfig) return;
      setFirebaseStatus('syncing');
      const ok = await syncProjectToFirebase(effectiveFirebaseConfig, project);
      setFirebaseStatus(ok ? 'connected' : 'local');
      if (ok && !project.syncedToFirebase) {
        setProjects((prev) =>
          prev.map((p) => (p.id === project.id ? { ...p, syncedToFirebase: true } : p))
        );
      }
    },
    [effectiveFirebaseConfig]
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

  const handleUpdateGemini = useCallback(
    (geminiApiKey: string, geminiModel: string, thinkingLevel: ThinkingLevel) => {
      setSettings((prev) => {
        const next = { ...prev, geminiApiKey, geminiModel, thinkingLevel };
        void invokeSaveStudioData(STORAGE_SETTINGS_KEY, JSON.stringify(next));
        return next;
      });
    },
    []
  );

  const handleSelectProject = useCallback(
    (id: string) => {
      setActiveProjectId(id);
      setDesignOverrides(EMPTY_OVERRIDES);
      const target = projects.find((p) => p.id === id);
      const ver =
        target?.versions.find((v) => v.id === target.activeVersionId) ??
        target?.versions[target.versions.length - 1];
      if (ver?.blueprint.recommendedView) {
        setViewMode(ver.blueprint.recommendedView);
      }
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileTab('preview');
      }
    },
    [projects]
  );

  const handleCreateNewProject = useCallback(
    (preset?: PresetCatalogEntry) => {
      const chosenBlueprint = preset?.blueprint ?? DEFAULT_POC_BLUEPRINT;
      const cloned = JSON.parse(JSON.stringify(chosenBlueprint)) as AppBlueprint;
      const existingNames = new Set(projects.map((p) => p.clientName.trim().toLocaleLowerCase('tr-TR')));
      const baseName = cloned.clientName.trim();
      if (existingNames.has(baseName.toLocaleLowerCase('tr-TR'))) {
        let idx = 2;
        while (existingNames.has(`${baseName} (${idx})`.toLocaleLowerCase('tr-TR'))) {
          idx += 1;
        }
        cloned.clientName = `${baseName} (${idx})`;
      }
      const newProj = buildProjectFromBlueprint(cloned);
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setDesignOverrides(EMPTY_OVERRIDES);
      if (cloned.recommendedView) {
        setViewMode(cloned.recommendedView);
      }
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileTab('preview');
      }
      void persistProjectCloud(newProj);
    },
    [persistProjectCloud, projects]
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
      if (effectiveFirebaseConfig) {
        void deleteProjectFromFirebase(effectiveFirebaseConfig, id);
      }
    },
    [activeProjectId, effectiveFirebaseConfig]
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

  const handleDirectHtmlChange = useCallback(
    (newHtml: string) => {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          return {
            ...p,
            updatedAt: now,
            versions: p.versions.map((v) =>
              v.id === activeVersion.id
                ? {
                    ...v,
                    blueprint: {
                      ...v.blueprint,
                      renderMode: 'sandbox',
                      customHtmlOverlay: newHtml,
                    },
                  }
                : v
            ),
          };
        })
      );
    },
    [activeProject.id, activeVersion.id]
  );

  const runRevisionForTarget = useCallback(
    async (
      targetProject: ProjectSession,
      targetBlueprint: AppBlueprint,
      payload: {
        text: string;
        displayText?: string;
        inputType: 'text' | 'voice';
        audioBase64?: string;
        audioMimeType?: string;
        durationSec?: number;
        images?: ReferenceImage[];
        fromScratch?: boolean;
        thinkingLevelOverride?: ThinkingLevel;
      }
    ) => {
      if (isGenerating) return;

      const projectId = targetProject.id;
      const now = new Date().toISOString();
      const userMsgId = createUid('msg');
      const imgNote =
        payload.images && payload.images.length > 0
          ? ` (+${payload.images.length} görsel)`
          : '';

      const visibleContent =
        (payload.displayText?.trim() ||
          payload.text.trim() ||
          `Sesli komut (${payload.durationSec ?? 1}s)`) + imgNote;

      const userMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content: visibleContent,
        createdAt: now,
        inputType: payload.inputType,
        transcript: payload.inputType === 'voice' ? payload.text.trim() || undefined : undefined,
      };

      // Deduplicate failed retry turns: if previous turn failed with identical visible text, replace it
      const existingMessages = targetProject.messages;
      let baseMessages = existingMessages;
      const lastMsg = existingMessages[existingMessages.length - 1];
      const prevMsg = existingMessages[existingMessages.length - 2];
      if (lastMsg?.isError && prevMsg?.role === 'user' && prevMsg.content === visibleContent) {
        baseMessages = existingMessages.slice(0, -2);
      }

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, messages: [...baseMessages, userMsg], updatedAt: now }
            : p
        )
      );

      setIsGenerating(true);
      setGeneratingStatus(`${settings.geminiModel || DEFAULT_GEMINI_MODEL} bağlanıyor...`);

      try {
        const result = await generateBlueprintRevision({
          prompt: payload.text,
          currentBlueprint: targetBlueprint,
          history: baseMessages,
          apiKey: settings.geminiApiKey,
          hasServerKey,
          model: settings.geminiModel,
          thinkingLevel: settings.thinkingLevel || 'MEDIUM',
          thinkingLevelOverride: payload.thinkingLevelOverride,
          presets,
          audioBase64: payload.audioBase64,
          audioMimeType: payload.audioMimeType,
          images: payload.images,
          fromScratch: payload.fromScratch,
          onProgress: (statusText) => setGeneratingStatus(statusText),
        });

        const nextVerNum =
          targetProject.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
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
          usedModel: result.usedModel,
          usedTier: result.usedTier,
          appliedMode: result.appliedMode,
        };

        const patchedMessages = baseMessages
          .concat(userMsg)
          .map((m) =>
            m.id === userMsgId && result.transcript
              ? {
                  ...m,
                  transcript: result.transcript,
                  content: payload.displayText?.trim() || payload.text.trim() || result.transcript,
                }
              : m
          );

        const nextProjectSnapshot: ProjectSession = {
          ...targetProject,
          clientName: result.blueprint.clientName,
          projectName: result.blueprint.appName,
          sector: result.blueprint.sector,
          updatedAt: finishedAt,
          versions: [...targetProject.versions, newVersion],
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
                    content: payload.displayText?.trim() || payload.text.trim() || result.transcript,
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
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setMobileTab('preview');
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Hata oluştu.';
        const errorBubble: ChatMessage = {
          id: createUid('msg'),
          role: 'assistant',
          content: `Uygulanamadı: ${errMsg}`,
          createdAt: new Date().toISOString(),
          isError: true,
        };
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  messages: [...p.messages, errorBubble],
                  updatedAt: new Date().toISOString(),
                }
              : p
          )
        );
      } finally {
        setIsGenerating(false);
        setGeneratingStatus('');
      }
    },
    [
      hasServerKey,
      isGenerating,
      persistProjectCloud,
      presets,
      settings.geminiApiKey,
      settings.geminiModel,
      settings.thinkingLevel,
    ]
  );

  const handleCreatePocFromWizard = useCallback(
    (spec: NewPocSpec) => {
      const baseBp =
        spec.pocCategory === 'field-mobile'
          ? FIELD_SERVICE_BLUEPRINT
          : spec.pocCategory === 'consumer-mobile'
            ? CONSUMER_COFFEE_BLUEPRINT
            : SAP_PORTAL_BLUEPRINT;

      const themedBlueprint = buildThemedPocBlueprint(baseBp, spec);
      const newProject = buildProjectFromBlueprint(themedBlueprint, {
        welcomeText: `${spec.clientName} hazır. Revizyon yaz veya görsel ekle.`,
      });

      setProjects((prev) => [newProject, ...prev]);
      setActiveProjectId(newProject.id);
      setDesignOverrides(EMPTY_OVERRIDES);
      setViewMode(spec.recommendedView);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileTab('preview');
      }
      void persistProjectCloud(newProject);

      if (isLiveGemini) {
        const imgHint =
          spec.images.length > 0
            ? ` Eklenen ${spec.images.length} referans görselin renk, düzen ve marka hissini doğrudan uygula.`
            : '';
        void runRevisionForTarget(newProject, themedBlueprint, {
          text: `${spec.clientName} için "${spec.brief}" talebine göre sıfırdan, etkileşimli tek dosyalık HTML5+CSS3+JS ${
            spec.recommendedView === 'mobile'
              ? 'mobil uygulama'
              : spec.recommendedView === 'split'
                ? 'web ve mobil responsive uygulama'
                : 'web uygulaması'
          } tasarla. Tasarım dili: ${spec.designStyle}. Entegrasyon: ${spec.integration}. Ana marka rengi: ${spec.accentHex}.${imgHint} Eski şablon içeriği kullanma; tüm ekranlar ve veriler ${spec.clientName} markasına özel olsun.`,
          inputType: 'text',
          images: spec.images,
          fromScratch: true,
        });
      }
    },
    [isLiveGemini, persistProjectCloud, runRevisionForTarget]
  );

  const handleSendText = useCallback(
    (text: string, images?: ReferenceImage[]) => {
      void runRevisionForTarget(activeProject, activeBlueprint, {
        text,
        inputType: 'text',
        images,
      });
    },
    [activeBlueprint, activeProject, runRevisionForTarget]
  );

  const handleSendVoice = useCallback(
    (
      audioBase64: string,
      mimeType: string,
      transcript: string,
      durationSec: number,
      images?: ReferenceImage[]
    ) => {
      void runRevisionForTarget(activeProject, activeBlueprint, {
        text: transcript,
        inputType: 'voice',
        audioBase64,
        audioMimeType: mimeType,
        durationSec,
        images,
      });
    },
    [activeBlueprint, activeProject, runRevisionForTarget]
  );

  const handleSelfHealError = useCallback(
    (errorMsg: string) => {
      void runRevisionForTarget(activeProject, activeBlueprint, {
        displayText: '🔧 Otomatik hata düzeltme',
        text: `Önizleme hatasını düzelt: ${errorMsg.slice(0, 120)}`,
        inputType: 'text',
        thinkingLevelOverride: 'LOW',
      });
    },
    [activeBlueprint, activeProject, runRevisionForTarget]
  );

  const handleAutoFixResponsive = useCallback(() => {
    void runRevisionForTarget(activeProject, activeBlueprint, {
      text: 'Mobil görünümdeki yatay taşmayı ve kenar çubuğunu @media (max-width: 640px) ile tam responsive yap',
      inputType: 'text',
    });
  }, [activeBlueprint, activeProject, runRevisionForTarget]);

  const handlePolishDesign = useCallback(() => {
    void runRevisionForTarget(activeProject, activeBlueprint, {
      displayText: '✨ Parlat · Art-director polish',
      text: 'Kıdemli ürün tasarımcısı gözüyle bu ekranı baştan parlat: tipografi hiyerarşisini, boşluk düzenini, kontrastı, inline SVG ikonlarını, kart estetiğini ve mobil alt navigasyon sabitlemesini Apple/Linear/Fiori seviyesine çıkar; sahte durum çubuklarını ve çiğ gökkuşağı renklerini temizle, tüm etkileşimleri koru.',
      inputType: 'text',
    });
  }, [activeBlueprint, activeProject, runRevisionForTarget]);

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden overflow-x-hidden bg-[#09090b] text-zinc-100">
      <HeaderBar
        clientName={activeProject.clientName}
        projects={projects}
        activeProjectId={activeProject.id}
        onSelectProject={handleSelectProject}
        onOpenNewPoc={() => setNewPocOpen(true)}
        versions={activeProject.versions}
        activeVersion={activeVersion}
        onSelectVersion={handleSelectVersion}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((s) => !s)}
        designPanelOpen={designPanelOpen}
        onToggleDesignPanel={() => setDesignPanelOpen((d) => !d)}
        showCode={showCode}
        onToggleCode={() => setShowCode((c) => !c)}
        isLiveGemini={isLiveGemini}
        hasServerKey={hasServerKey}
        geminiApiKey={settings.geminiApiKey}
        geminiModel={settings.geminiModel}
        thinkingLevel={settings.thinkingLevel || 'MEDIUM'}
        onUpdateGemini={handleUpdateGemini}
        onPolishDesign={handlePolishDesign}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((f) => !f)}
        firebaseConnected={firebaseStatus === 'connected'}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        isGenerating={isGenerating}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {!isFullscreen && (
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            projects={projects}
            activeProjectId={activeProject.id}
            onSelectProject={handleSelectProject}
            onOpenNewPoc={() => setNewPocOpen(true)}
            onCreateNewProject={handleCreateNewProject}
            onDeleteProject={handleDeleteProject}
            onOpenSettings={() => setSettingsOpen(true)}
            presets={presets}
          />
        )}

        {!isFullscreen && (
          <div
            className={`${
              mobileTab === 'chat' ? 'flex w-full' : 'hidden'
            } md:flex md:w-[300px] lg:w-[332px] xl:w-[356px] shrink-0 h-full min-h-0 flex-col`}
          >
            <ChatPanel
              messages={activeProject.messages}
              versions={activeProject.versions}
              activeVersionId={activeProject.activeVersionId}
              pocCategory={activeBlueprint.pocCategory}
              isGenerating={isGenerating}
              generatingStatus={generatingStatus}
              onSendText={handleSendText}
              onSendVoice={handleSendVoice}
              onSelectVersion={handleSelectVersion}
            />
          </div>
        )}

        <main
          className={`${
            mobileTab === 'preview' || isFullscreen ? 'flex' : 'hidden'
          } md:flex flex-1 min-w-0 h-full min-h-0 relative stage-grid overflow-hidden flex-col`}
        >
          <PreviewStage
            blueprint={activeBlueprint}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((f) => !f)}
            isGenerating={isGenerating}
            onSelfHealError={handleSelfHealError}
            onQuickApproveExport={() => setExportOpen(true)}
            designOverrides={designOverrides}
            showCode={showCode}
            onDirectHtmlChange={handleDirectHtmlChange}
            onAutoFixResponsive={handleAutoFixResponsive}
          />
        </main>

        {/* Mobile full-width Design tab (< md) */}
        {!isFullscreen && mobileTab === 'design' && (
          <div className="flex md:hidden flex-1 w-full h-full min-h-0 flex-col">
            <DesignPanel
              open
              fullWidth
              onClose={() => setMobileTab('preview')}
              overrides={designOverrides}
              onChange={setDesignOverrides}
              onReset={() => setDesignOverrides(EMPTY_OVERRIDES)}
            />
          </div>
        )}

        {/* Desktop slide-over Design panel (>= md) */}
        {!isFullscreen && (
          <div className="hidden md:flex shrink-0 h-full">
            <DesignPanel
              open={designPanelOpen}
              onClose={() => setDesignPanelOpen(false)}
              overrides={designOverrides}
              onChange={setDesignOverrides}
              onReset={() => setDesignOverrides(EMPTY_OVERRIDES)}
            />
          </div>
        )}
      </div>

      {/* Mobile Bottom Tab Navigation (< md) */}
      {!isFullscreen && (
        <nav
          aria-label="Mobil navigasyon"
          className="md:hidden shrink-0 border-t border-white/[0.08] bg-[#0b0b0e] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="h-[52px] grid grid-cols-3">
            {[
              { id: 'preview' as const, label: 'Önizleme', icon: Eye, dot: false, pulse: false },
              {
                id: 'chat' as const,
                label: 'Sohbet',
                icon: MessageSquare,
                dot: isGenerating,
                pulse: isGenerating,
              },
              {
                id: 'design' as const,
                label: 'Tasarım',
                icon: SlidersHorizontal,
                dot: hasActiveOverrides,
                pulse: false,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileTab(tab.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition cursor-pointer ${
                    active ? 'text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-4 h-4" />
                    {tab.dot && (
                      <span
                        className={`absolute -top-0.5 -right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 ${
                          tab.pulse ? 'animate-ping' : ''
                        }`}
                      />
                    )}
                  </span>
                  <span>{tab.label}</span>
                  {active && (
                    <span className="absolute top-0 inset-x-8 h-[1.5px] rounded-full bg-zinc-100" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <NewPocModal
        open={newPocOpen}
        onClose={() => setNewPocOpen(false)}
        onCreatePoc={handleCreatePocFromWizard}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        firebaseStatus={firebaseStatus}
        effectiveFirebaseProjectId={effectiveFirebaseConfig?.projectId}
        hasServerKey={hasServerKey}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        blueprint={activeBlueprint}
        firebaseConfig={settings.firebaseConfig}
        defaultExportDir={settings.defaultExportDir}
        geminiApiKey={settings.geminiApiKey}
        geminiModel={settings.geminiModel}
        hasServerKey={hasServerKey}
      />
    </div>
  );
}
