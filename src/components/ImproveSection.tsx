import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  GitCompare,
  Globe,
  Layers,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  UploadCloud,
  Wand2,
  Wrench,
} from 'lucide-react';
import type {
  CustomIdeaVersion,
  FindingCategory,
  FindingSeverity,
  FindingStatus,
  IdeaPackage,
  ImprovedVersionSnapshot,
  ImprovementAudit,
  ImprovementFinding,
  PromptSubAnalysis,
  ReformulatePreset,
} from '../types';
import {
  buildStaticCustomIdeaVersion,
  buildStaticDeepenedPrompt,
  buildStaticFindingDeepDive,
  buildStaticImprovementAudit,
  buildStaticReformulatedVersion,
  buildStaticRemediationZip,
  isNonJsonApiResponse,
  isStaticPagesHost,
  REFORMULATE_PRESET_META,
} from '../utils/staticFallback';

interface ImproveSectionProps {
  prefilledIdea: IdeaPackage | null;
  onClearPrefilledIdea: () => void;
}

const LOCAL_STORAGE_KEY = 'zaravia_audits_v2';

const PIPELINE_STEPS = [
  { name: 'Detector de Contenido', role: 'Identifica código, texto, imagen, audio o paquete' },
  { name: 'Investigador Web de Referentes', role: 'Busca en la web estándares y ejemplos relevantes' },
  { name: 'Inspector de Errores y Mantenimiento', role: 'Busca fallos técnicos, huecos y deuda' },
  { name: 'Director de Diseño e Identidad', role: 'Refuerza estilo propio, UX y estética' },
  { name: 'Estratega de Mecánica y Producto', role: 'Pulimenta reglas, ritmo y propuesta de valor' },
  { name: 'Verificador de Prompt Especializado', role: 'Audita el prompt maestro y sintetiza la comparativa' },
];

const CATEGORY_LABELS: Record<FindingCategory, string> = {
  error: 'Error técnico',
  design: 'Diseño',
  strategy: 'Estrategia',
  identity: 'Identidad',
  maintenance: 'Mantenimiento',
};

const SEVERITY_LABELS: Record<FindingSeverity, string> = {
  alta: 'Prioridad alta',
  media: 'Prioridad media',
  baja: 'Prioridad baja',
};

const STATUS_OPTIONS: Array<{ value: FindingStatus; label: string }> = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en_curso', label: 'En curso' },
  { value: 'resuelto', label: 'Resuelto' },
];

function loadLocalAudits(): ImprovementAudit[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem('zaravia_audits_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAudits(audits: ImprovementAudit[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(audits.slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
}

function mergeAudits(serverAudits: ImprovementAudit[], localAudits: ImprovementAudit[]): ImprovementAudit[] {
  const byId = new Map<string, ImprovementAudit>();
  for (const a of localAudits) {
    byId.set(a.id, a);
  }
  for (const srv of serverAudits) {
    const loc = byId.get(srv.id);
    if (!loc) {
      byId.set(srv.id, srv);
      continue;
    }
    const mergedFindings = srv.findings.map((sf) => {
      const lf = loc.findings.find((item) => item.id === sf.id);
      return {
        ...sf,
        status: sf.status || lf?.status || 'pendiente',
        deepDive: sf.deepDive || lf?.deepDive,
      };
    });
    byId.set(srv.id, {
      ...srv,
      remediation: srv.remediation || loc.remediation,
      versions: (srv.versions?.length ? srv.versions : loc.versions) ?? [],
      customVersions: (srv.customVersions?.length ? srv.customVersions : loc.customVersions) ?? [],
      originalIdeaSnapshot: srv.originalIdeaSnapshot || loc.originalIdeaSnapshot,
      promptSubAnalysis: srv.promptSubAnalysis || loc.promptSubAnalysis,
      findings: mergedFindings,
    });
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function triggerFileDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function ImproveSection({
  prefilledIdea,
  onClearPrefilledIdea,
}: ImproveSectionProps) {
  const [audits, setAudits] = useState<ImprovementAudit[]>(() => loadLocalAudits());
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(
    () => loadLocalAudits()[0]?.id ?? null
  );

  const [projectTitle, setProjectTitle] = useState('');
  const [ideaText, setIdeaText] = useState('');
  const [promptComment, setPromptComment] = useState('');
  const [projectFile, setProjectFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [activeAgentIdx, setActiveAgentIdx] = useState(0);
  const [scanError, setScanError] = useState('');

  const [applyingFixesId, setApplyingFixesId] = useState<string | null>(null);
  const [applyError, setApplyError] = useState('');

  // Prompt Sub-Analysis & Refinement State
  const [promptRefineComment, setPromptRefineComment] = useState('');
  const [refiningPrompt, setRefiningPrompt] = useState(false);
  const [refinePromptError, setRefinePromptError] = useState('');
  const [showSubAnalysisDetails, setShowSubAnalysisDetails] = useState(true);

  // Comparison & Version Selection State
  const [activeVersionNum, setActiveVersionNum] = useState<number>(1);
  const [selectedChangeIds, setSelectedChangeIds] = useState<string[]>([]);
  const [customVersionName, setCustomVersionName] = useState('');
  const [customVersionNote, setCustomVersionNote] = useState('');
  const [creatingCustomVersion, setCreatingCustomVersion] = useState(false);
  const [customVersionError, setCustomVersionError] = useState('');

  // Quick Reformulation State
  const [reformulatePreset, setReformulatePreset] = useState<ReformulatePreset>('sorprendente');
  const [reformulateNote, setReformulateNote] = useState('');
  const [reformulating, setReformulating] = useState(false);
  const [reformulateError, setReformulateError] = useState('');

  const [statusFilter, setStatusFilter] = useState<'all' | FindingStatus>('all');
  const [loadingDeepDiveId, setLoadingDeepDiveId] = useState<string | null>(null);
  const [expandedDeepDiveIds, setExpandedDeepDiveIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const uploadedFilesMapRef = useRef<Map<string, File>>(new Map());

  useEffect(() => {
    if (!prefilledIdea) return;
    setProjectTitle(`Refuerzo de "${prefilledIdea.randomName}"`);
    setIdeaText(
      [
        `Nombre del proyecto: ${prefilledIdea.randomName}`,
        `Canal híbrido: ${prefilledIdea.channel}`,
        `Situación o conflicto: ${prefilledIdea.situation}`,
        `Elementos obligatorios: ${prefilledIdea.elements.join(' · ')}`,
        `Mecánica base: ${prefilledIdea.mechanic}`,
        '',
        'Nota para los subagentes: dime errores de planteamiento, mejoras visuales/identidad y pasos para hacerla despegar sin perder su esencia.',
      ].join('\n')
    );
  }, [prefilledIdea]);

  useEffect(() => {
    if (!scanning) return;
    const timer = window.setInterval(() => {
      setActiveAgentIdx((prev) => (prev + 1) % PIPELINE_STEPS.length);
    }, 620);
    return () => window.clearInterval(timer);
  }, [scanning]);

  useEffect(() => {
    let active = true;
    async function loadServerAudits() {
      if (isStaticPagesHost()) return;
      try {
        const res = await fetch('/api/improve');
        if (!res.ok || isNonJsonApiResponse(res)) return;
        const data = await res.json();
        if (!active) return;
        const serverList = Array.isArray(data.audits) ? (data.audits as ImprovementAudit[]) : [];
        const merged = mergeAudits(serverList, loadLocalAudits());
        setAudits(merged);
        saveLocalAudits(merged);
        setSelectedAuditId((prev) => prev || merged[0]?.id || null);
      } catch {
        // keep local audits
      }
    }
    void loadServerAudits();
    return () => {
      active = false;
    };
  }, []);

  const currentAudit = useMemo(
    () => audits.find((a) => a.id === selectedAuditId) ?? audits[0] ?? null,
    [audits, selectedAuditId]
  );

  // Ensure older local audits still display a clean comparison snapshot
  const resolvedVersions = useMemo<ImprovedVersionSnapshot[]>(() => {
    if (!currentAudit) return [];
    if (currentAudit.versions && currentAudit.versions.length > 0) {
      return currentAudit.versions;
    }
    const synthesized = buildStaticImprovementAudit({
      projectTitle: currentAudit.title,
      ideaText: currentAudit.inputPreview,
      fileName: currentAudit.fileName,
    });
    return synthesized.versions ?? [];
  }, [currentAudit]);

  const activeVersion = useMemo<ImprovedVersionSnapshot | null>(() => {
    if (resolvedVersions.length === 0) return null;
    return (
      resolvedVersions.find((v) => v.versionNumber === activeVersionNum) ??
      resolvedVersions[resolvedVersions.length - 1]
    );
  }, [resolvedVersions, activeVersionNum]);

  useEffect(() => {
    if (!currentAudit) return;
    const latestNum = resolvedVersions[resolvedVersions.length - 1]?.versionNumber ?? 1;
    setActiveVersionNum(latestNum);
  }, [currentAudit?.id]);

  useEffect(() => {
    if (!activeVersion) {
      setSelectedChangeIds([]);
      return;
    }
    setSelectedChangeIds(activeVersion.changes.map((c) => c.id));
  }, [activeVersion?.versionNumber, currentAudit?.id]);

  const statusCounts = useMemo(() => {
    const counts = { pendiente: 0, en_curso: 0, resuelto: 0 };
    if (!currentAudit) return counts;
    for (const f of currentAudit.findings) {
      counts[f.status || 'pendiente'] += 1;
    }
    return counts;
  }, [currentAudit]);

  const filteredFindings = useMemo(() => {
    if (!currentAudit) return [];
    if (statusFilter === 'all') return currentAudit.findings;
    return currentAudit.findings.filter((f) => f.status === statusFilter);
  }, [currentAudit, statusFilter]);

  function commitAuditsUpdate(updater: (prev: ImprovementAudit[]) => ImprovementAudit[]) {
    setAudits((prev) => {
      const next = updater(prev);
      saveLocalAudits(next);
      return next;
    });
  }

  async function handleCopyText(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 2200);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleAnalyzeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!ideaText.trim() && !projectFile) {
      setScanError('Escribe una idea, pega código o adjunta un archivo para iniciar el escaneo.');
      return;
    }

    setScanError('');
    setApplyError('');
    setRefinePromptError('');
    setReformulateError('');
    setCustomVersionError('');
    setScanning(true);
    setActiveAgentIdx(0);

    try {
      const fileForStatic = projectFile;
      const trimmedPromptComment = promptComment.trim();

      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 600));
        const fallbackAudit = buildStaticImprovementAudit({
          projectTitle,
          ideaText,
          promptComment: trimmedPromptComment || undefined,
          fileName: projectFile?.name,
        });
        if (fileForStatic) {
          fallbackAudit.hasUploadedFile = true;
          uploadedFilesMapRef.current.set(fallbackAudit.id, fileForStatic);
        }
        commitAuditsUpdate((prev) => [fallbackAudit, ...prev]);
        setSelectedAuditId(fallbackAudit.id);
        setActiveVersionNum(1);
        setProjectFile(null);
        setPromptComment('');
        onClearPrefilledIdea();
        return;
      }

      const formData = new FormData();
      formData.append('projectTitle', projectTitle);
      formData.append('ideaText', ideaText);
      if (trimmedPromptComment) {
        formData.append('promptComment', trimmedPromptComment);
      }
      if (projectFile) {
        formData.append('projectFile', projectFile);
      }

      const res = await fetch('/api/improve/analyze', {
        method: 'POST',
        body: formData,
      });

      if (isNonJsonApiResponse(res)) {
        const fallbackAudit = buildStaticImprovementAudit({
          projectTitle,
          ideaText,
          promptComment: trimmedPromptComment || undefined,
          fileName: projectFile?.name,
        });
        if (fileForStatic) {
          fallbackAudit.hasUploadedFile = true;
          uploadedFilesMapRef.current.set(fallbackAudit.id, fileForStatic);
        }
        commitAuditsUpdate((prev) => [fallbackAudit, ...prev]);
        setSelectedAuditId(fallbackAudit.id);
        setActiveVersionNum(1);
        setProjectFile(null);
        setPromptComment('');
        onClearPrefilledIdea();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo completar el escaneo multiagente.');
      }

      const newAudit = data.audit as ImprovementAudit;
      if (fileForStatic) {
        uploadedFilesMapRef.current.set(newAudit.id, fileForStatic);
      }
      commitAuditsUpdate((prev) => [newAudit, ...prev.filter((a) => a.id !== newAudit.id)]);
      setSelectedAuditId(newAudit.id);
      setActiveVersionNum(newAudit.versions?.[0]?.versionNumber ?? 1);
      setProjectFile(null);
      setPromptComment('');
      onClearPrefilledIdea();
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Error al escanear tu proyecto.');
    } finally {
      setScanning(false);
    }
  }

  async function handleRefineMasterPrompt(e?: FormEvent) {
    e?.preventDefault();
    if (!currentAudit || refiningPrompt) return;
    const trimmed = promptRefineComment.trim();
    if (trimmed.length < 3) {
      setRefinePromptError(
        'Escribe un comentario o exigencia (aunque sea breve o vaga) para que los subagentes la desglosen.'
      );
      return;
    }

    setRefinePromptError('');
    setRefiningPrompt(true);

    const applyStaticRefinement = () => {
      const nextCount = (currentAudit.promptSubAnalysis?.iterationCount ?? 0) + 1;
      const built = buildStaticDeepenedPrompt({
        title: currentAudit.title,
        contentType: currentAudit.detectedContentType,
        languageOrMedium: currentAudit.detectedLanguageOrMedium,
        originalRaw: currentAudit.originalIdeaSnapshot?.rawText || currentAudit.inputPreview,
        userComment: trimmed,
        iterationCount: nextCount,
      });
      commitAuditsUpdate((prev) =>
        prev.map((a) =>
          a.id === currentAudit.id
            ? {
                ...a,
                verifiedMasterPrompt: built.verifiedMasterPrompt,
                promptVerificationNotes: built.promptVerificationNotes,
                promptSubAnalysis: built.promptSubAnalysis,
              }
            : a
        )
      );
      setPromptRefineComment('');
      setShowSubAnalysisDetails(true);
    };

    try {
      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 450));
        applyStaticRefinement();
        return;
      }

      const res = await fetch(`/api/improve/${currentAudit.id}/refine-prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userComment: trimmed }),
      });

      if (isNonJsonApiResponse(res)) {
        applyStaticRefinement();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo subanalizar y reconstruir el Prompt Maestro.');
      }

      const updatedAudit = data.audit as ImprovementAudit;
      commitAuditsUpdate((prev) =>
        prev.map((a) => (a.id === updatedAudit.id ? updatedAudit : a))
      );
      setPromptRefineComment('');
      setShowSubAnalysisDetails(true);
    } catch (err) {
      setRefinePromptError(
        err instanceof Error ? err.message : 'Error al subanalizar el comentario.'
      );
    } finally {
      setRefiningPrompt(false);
    }
  }

  async function handleReformulate(presetOverride?: ReformulatePreset) {
    if (!currentAudit || reformulating) return;
    const chosenPreset = presetOverride ?? reformulatePreset;
    setReformulatePreset(chosenPreset);
    setReformulateError('');
    setReformulating(true);

    try {
      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 420));
        const nextSnap = buildStaticReformulatedVersion(currentAudit, chosenPreset, reformulateNote);
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === currentAudit.id
              ? { ...a, versions: [...(a.versions ?? resolvedVersions), nextSnap] }
              : a
          )
        );
        setActiveVersionNum(nextSnap.versionNumber);
        return;
      }

      const res = await fetch(`/api/improve/${currentAudit.id}/reformulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preset: chosenPreset,
          customNote: reformulateNote.trim() || undefined,
        }),
      });

      if (isNonJsonApiResponse(res)) {
        const nextSnap = buildStaticReformulatedVersion(currentAudit, chosenPreset, reformulateNote);
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === currentAudit.id
              ? { ...a, versions: [...(a.versions ?? resolvedVersions), nextSnap] }
              : a
          )
        );
        setActiveVersionNum(nextSnap.versionNumber);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo reformular la versión mejorada.');
      }

      const updatedAudit = data.audit as ImprovementAudit;
      const newVersion = data.version as ImprovedVersionSnapshot;
      commitAuditsUpdate((prev) =>
        prev.map((a) => (a.id === updatedAudit.id ? updatedAudit : a))
      );
      setActiveVersionNum(newVersion.versionNumber);
    } catch (err) {
      setReformulateError(err instanceof Error ? err.message : 'Error al reformular la propuesta.');
    } finally {
      setReformulating(false);
    }
  }

  function toggleSelectedChange(changeId: string) {
    setSelectedChangeIds((prev) =>
      prev.includes(changeId) ? prev.filter((id) => id !== changeId) : [...prev, changeId]
    );
  }

  async function handleCreateCustomVersion() {
    if (!currentAudit || !activeVersion || creatingCustomVersion) return;
    if (selectedChangeIds.length === 0) {
      setCustomVersionError('Marca al menos un cambio en la comparativa para armar tu versión personalizada.');
      return;
    }

    setCustomVersionError('');
    setCreatingCustomVersion(true);

    try {
      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 320));
        const customVer = buildStaticCustomIdeaVersion({
          audit: currentAudit,
          sourceVersion: activeVersion,
          selectedChangeIds,
          customName: customVersionName,
          customNote: customVersionNote,
        });
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === currentAudit.id
              ? { ...a, customVersions: [customVer, ...(a.customVersions ?? [])] }
              : a
          )
        );
        setCustomVersionName('');
        setCustomVersionNote('');
        return;
      }

      const res = await fetch(`/api/improve/${currentAudit.id}/custom-version`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceVersionNumber: activeVersion.versionNumber,
          selectedChangeIds,
          customName: customVersionName.trim() || undefined,
          customNote: customVersionNote.trim() || undefined,
        }),
      });

      if (isNonJsonApiResponse(res)) {
        const customVer = buildStaticCustomIdeaVersion({
          audit: currentAudit,
          sourceVersion: activeVersion,
          selectedChangeIds,
          customName: customVersionName,
          customNote: customVersionNote,
        });
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === currentAudit.id
              ? { ...a, customVersions: [customVer, ...(a.customVersions ?? [])] }
              : a
          )
        );
        setCustomVersionName('');
        setCustomVersionNote('');
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo generar la versión personalizada.');
      }

      const updatedAudit = data.audit as ImprovementAudit;
      commitAuditsUpdate((prev) =>
        prev.map((a) => (a.id === updatedAudit.id ? updatedAudit : a))
      );
      setCustomVersionName('');
      setCustomVersionNote('');
    } catch (err) {
      setCustomVersionError(
        err instanceof Error ? err.message : 'Error al crear versión personalizada.'
      );
    } finally {
      setCreatingCustomVersion(false);
    }
  }

  async function handleGenerateFixesAndReturnZip(audit: ImprovementAudit) {
    setApplyError('');
    setApplyingFixesId(audit.id);

    try {
      const localFile = uploadedFilesMapRef.current.get(audit.id);

      if (isStaticPagesHost() || (!audit.hasUploadedFile && localFile)) {
        const remediation = await buildStaticRemediationZip(audit, localFile);
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === audit.id
              ? {
                  ...a,
                  remediation,
                  findings: a.findings.map((f) => ({ ...f, status: 'resuelto' })),
                }
              : a
          )
        );
        triggerFileDownload(remediation.downloadUrl, remediation.downloadFileName);
        return;
      }

      const res = await fetch(`/api/improve/${audit.id}/apply-fixes`, {
        method: 'POST',
      });

      if (isNonJsonApiResponse(res)) {
        const remediation = await buildStaticRemediationZip(audit, localFile);
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === audit.id
              ? {
                  ...a,
                  remediation,
                  findings: a.findings.map((f) => ({ ...f, status: 'resuelto' })),
                }
              : a
          )
        );
        triggerFileDownload(remediation.downloadUrl, remediation.downloadFileName);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudieron generar las correcciones para el archivo.');
      }

      const updatedAudit = data.audit as ImprovementAudit;
      commitAuditsUpdate((prev) =>
        prev.map((a) => (a.id === updatedAudit.id ? updatedAudit : a))
      );

      if (updatedAudit.remediation?.downloadUrl) {
        triggerFileDownload(
          updatedAudit.remediation.downloadUrl,
          updatedAudit.remediation.downloadFileName
        );
      }
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Error al generar el archivo corregido.');
    } finally {
      setApplyingFixesId(null);
    }
  }

  async function handleStatusChange(auditId: string, findingId: string, nextStatus: FindingStatus) {
    commitAuditsUpdate((prev) =>
      prev.map((a) =>
        a.id === auditId
          ? {
              ...a,
              findings: a.findings.map((f) =>
                f.id === findingId ? { ...f, status: nextStatus } : f
              ),
            }
          : a
      )
    );

    if (isStaticPagesHost()) return;
    try {
      await fetch(`/api/improve/${auditId}/findings/${findingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch {
      // localStorage already persisted status
    }
  }

  async function handleRequestDeepDive(audit: ImprovementAudit, finding: ImprovementFinding) {
    if (finding.deepDive) {
      setExpandedDeepDiveIds((prev) => ({ ...prev, [finding.id]: !prev[finding.id] }));
      return;
    }

    setLoadingDeepDiveId(finding.id);
    try {
      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 320));
        const deepDive = buildStaticFindingDeepDive(audit, finding);
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === audit.id
              ? {
                  ...a,
                  findings: a.findings.map((f) =>
                    f.id === finding.id ? { ...f, deepDive } : f
                  ),
                }
              : a
          )
        );
        setExpandedDeepDiveIds((prev) => ({ ...prev, [finding.id]: true }));
        return;
      }

      const res = await fetch(`/api/improve/${audit.id}/findings/${finding.id}/detail`, {
        method: 'POST',
      });
      if (isNonJsonApiResponse(res) || !res.ok) {
        const deepDive = buildStaticFindingDeepDive(audit, finding);
        commitAuditsUpdate((prev) =>
          prev.map((a) =>
            a.id === audit.id
              ? {
                  ...a,
                  findings: a.findings.map((f) =>
                    f.id === finding.id ? { ...f, deepDive } : f
                  ),
                }
              : a
          )
        );
        setExpandedDeepDiveIds((prev) => ({ ...prev, [finding.id]: true }));
        return;
      }

      const data = await res.json();
      const updatedFinding = data.finding as ImprovementFinding;
      commitAuditsUpdate((prev) =>
        prev.map((a) =>
          a.id === audit.id
            ? {
                ...a,
                findings: a.findings.map((f) =>
                  f.id === finding.id ? updatedFinding : f
                ),
              }
            : a
        )
      );
      setExpandedDeepDiveIds((prev) => ({ ...prev, [finding.id]: true }));
    } finally {
      setLoadingDeepDiveId(null);
    }
  }

  const canGenerateCorrectedArchive = Boolean(
    currentAudit && (currentAudit.hasUploadedFile || currentAudit.fileName)
  );

  const originalRawText =
    currentAudit?.originalIdeaSnapshot?.rawText ||
    currentAudit?.inputPreview ||
    '';

  const customVersionsList: CustomIdeaVersion[] = currentAudit?.customVersions ?? [];

  return (
    <section id="mejorar" className="py-14 sm:py-18 border-b border-[#E2E6F0] dark:border-[#242E4A] bg-white dark:bg-[#13192B] transition-colors">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
        {/* Header */}
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-[#E84E3C] dark:text-[#FF7868] mb-2">
            Auditoría multiagente con investigación web, comparativa y versiones a medida
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121629] dark:text-[#EFF3FB] [text-wrap:balance]">
            Laboratorio para Mejorar Tu Idea o Proyecto
          </h2>
          <p className="text-base text-[#475069] dark:text-[#A8B3CF] mt-2">
            Envía una idea, código o archivo .zip. Seis subagentes investigan referentes web, detectan mejoras técnicas/estéticas, comparan tu versión original frente a la mejorada, te dejan elegir qué cambios conservar sin tocar tu original y reformulan en segundos.
          </p>
        </div>

        {/* Submission Form + Subagent Pipeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAnalyzeSubmit}
            className="lg:col-span-7 bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] rounded-2xl p-6 sm:p-7 space-y-4"
          >
            <div>
              <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="imp-title">
                Nombre de tu proyecto o idea
              </label>
              <input
                id="imp-title"
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="Ej. Solvanya v0.2, Mi cómic costero, Prototipo de plataforma..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#7B849E] dark:placeholder:text-[#6B789B]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="imp-text">
                Describe tu idea, problema actual o pega código / notas
              </label>
              <textarea
                id="imp-text"
                rows={5}
                value={ideaText}
                onChange={(e) => setIdeaText(e.target.value)}
                placeholder="Cuéntanos qué quieres construir, qué falla o qué se siente genérico todavía..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#7B849E] dark:placeholder:text-[#6B789B]"
              />
            </div>

            <label
              htmlFor="imp-file"
              className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border-2 border-dashed border-[#CBD2E6] dark:border-[#34436D] bg-white dark:bg-[#0E1424] hover:bg-[#EEF1F8] dark:hover:bg-[#162038] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <UploadCloud className="w-6 h-6 text-[#2541B2] dark:text-[#849DFF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] truncate">
                    {projectFile ? projectFile.name : 'Adjuntar archivo, código o proyecto (.zip)'}
                  </p>
                  <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                    Código (.ts, .js, .py, .cs, .html, .css), texto, .zip, imagen, audio o video
                  </p>
                </div>
              </div>
              {projectFile && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setProjectFile(null);
                  }}
                  className="text-xs font-semibold text-[#E84E3C] dark:text-[#FF7868] hover:underline shrink-0"
                >
                  Quitar
                </button>
              )}
              <input
                id="imp-file"
                type="file"
                accept=".ts,.tsx,.js,.jsx,.mjs,.cjs,.py,.cs,.gd,.lua,.html,.htm,.css,.scss,.json,.md,.txt,.yaml,.yml,.xml,.sql,.java,.cpp,.c,.h,.go,.rs,.php,.rb,.sh,.png,.jpg,.jpeg,.webp,.gif,.mp3,.wav,.ogg,.m4a,.mp4,.webm,.zip"
                onChange={(e) => setProjectFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>

            <div>
              <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1" htmlFor="imp-prompt-comment">
                Exigencia o comentario para el Prompt Maestro (opcional)
              </label>
              <input
                id="imp-prompt-comment"
                type="text"
                value={promptComment}
                onChange={(e) => setPromptComment(e.target.value)}
                placeholder="Ej. Haz que se sienta menos genérico, mejora la retención y busca referentes actuales..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#7B849E] dark:placeholder:text-[#6B789B]"
              />
              <p className="text-[11px] text-[#475069] dark:text-[#A8B3CF] mt-1">
                Aunque tu petición sea breve o vaga, los subagentes la subanalizarán, buscarán mejoras en línea y la integrarán en un solo prompt copiable.
              </p>
            </div>

            {scanError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                {scanError}
              </div>
            )}

            <button
              type="submit"
              disabled={scanning}
              className="w-full py-3.5 px-6 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wrench className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Investigando y escaneando con 6 subagentes...' : 'Escanear, investigar en web y mejorar'}
            </button>
          </form>

          {/* Subagent Pipeline Panel */}
          <div className="lg:col-span-5 bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#121629] dark:text-[#EFF3FB]">
                Escuadrón de subagentes
              </h3>
              <span className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF]">
                {scanning ? 'Análisis activo' : 'En espera'}
              </span>
            </div>

            <div className="divide-y divide-[#E2E6F0] dark:divide-[#283354]">
              {PIPELINE_STEPS.map((step, idx) => {
                const liveReport = currentAudit?.subAgents.find(
                  (s) => s.agentName === step.name
                );
                const isRunningThis = scanning && activeAgentIdx === idx;
                return (
                  <div key={step.name} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#121629] dark:text-[#EFF3FB]">{step.name}</p>
                      <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">{step.role}</p>
                    </div>
                    <span
                      className={`font-mono-tabular text-xs shrink-0 pt-0.5 ${
                        isRunningThis
                          ? 'text-[#E84E3C] dark:text-[#FF7868] font-bold'
                          : liveReport
                            ? 'text-[#0F8B7D] dark:text-[#3FD4C2] font-semibold'
                            : 'text-[#475069] dark:text-[#A8B3CF]'
                      }`}
                    >
                      {isRunningThis
                        ? 'Escaneando...'
                        : liveReport
                          ? liveReport.findingsCount > 0
                            ? `${liveReport.findingsCount} hallazgos`
                            : 'Verificado'
                          : 'Listo'}
                    </span>
                  </div>
                );
              })}
            </div>

            {audits.length > 0 && (
              <div className="pt-3 border-t border-[#E2E6F0] dark:border-[#283354]">
                <label className="block text-xs font-semibold text-[#475069] dark:text-[#A8B3CF] mb-1.5" htmlFor="audit-history-select">
                  Historial guardado ({audits.length})
                </label>
                <select
                  id="audit-history-select"
                  value={currentAudit?.id ?? ''}
                  onChange={(e) => setSelectedAuditId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-xs font-semibold text-[#121629] dark:text-[#EFF3FB]"
                >
                  {audits.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} · {a.detectedContentType}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Active Audit Result View */}
        {currentAudit && (
          <div className="space-y-8 pt-6 border-t border-[#E2E6F0] dark:border-[#242E4A]">
            {/* Detection + Progress Summary Strip */}
            <div className="bg-[#121629] dark:bg-[#1E2744] dark:border dark:border-[#34436D] text-white rounded-2xl p-6 sm:p-7 flex flex-col gap-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
                    <span className="font-semibold text-[#E89B26]">{currentAudit.detectedContentType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentAudit.detectedLanguageOrMedium}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentAudit.maturityStage}</span>
                    {currentAudit.fileName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Archivo: {currentAudit.fileName}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-2xl font-extrabold">{currentAudit.title}</h3>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-mono-tabular">
                  <span className="inline-flex items-center gap-1.5 text-amber-300">
                    <Clock className="w-4 h-4" />
                    {statusCounts.pendiente} pendientes
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 text-sky-300">
                    <Layers className="w-4 h-4" />
                    {statusCounts.en_curso} en curso
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                    {statusCounts.resuelto} resueltos
                  </span>
                </div>
              </div>

              {/* Generate Corrections & Return Corrected File / ZIP Bar */}
              {canGenerateCorrectedArchive && (
                <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs sm:text-sm text-slate-300">
                    ¿Quieres aplicar estas correcciones directamente sobre{' '}
                    <span className="font-semibold text-white">{currentAudit.fileName}</span>{' '}
                    y descargar el paquete corregido con el detalle de cambios?
                  </p>
                  <button
                    type="button"
                    onClick={() => handleGenerateFixesAndReturnZip(currentAudit)}
                    disabled={applyingFixesId === currentAudit.id}
                    className="px-5 py-2.5 bg-[#E84E3C] hover:bg-[#D13B29] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Wand2 className={`w-4 h-4 ${applyingFixesId === currentAudit.id ? 'animate-spin' : ''}`} />
                    {applyingFixesId === currentAudit.id
                      ? 'Aplicando correcciones y empaquetando...'
                      : currentAudit.remediation
                        ? 'Regenerar corrección y devolver .zip'
                        : 'Generar corrección y devolver archivo'}
                  </button>
                </div>
              )}
            </div>

            {applyError && (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-sm text-rose-800 dark:text-rose-200">
                {applyError}
              </div>
            )}

            {/* Complete Remediation Feedback & Download Card */}
            {currentAudit.remediation && (
              <div className="bg-[#EEF7F5] dark:bg-[#102A29] border border-[#0F8B7D]/40 dark:border-[#267A70]/50 rounded-2xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#0F8B7D] dark:text-[#3FD4C2]">
                      Correcciones aplicadas y empaquetadas
                    </p>
                    <h4 className="font-display text-xl font-bold text-[#121629] dark:text-[#EFF3FB]">
                      Resumen completo de cambios aplicados
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={currentAudit.remediation.downloadUrl}
                      download={currentAudit.remediation.downloadFileName}
                      className="px-4 py-2.5 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      Descargar .zip corregido
                    </a>
                    {currentAudit.remediation.rawDownloadUrl && (
                      <a
                        href={currentAudit.remediation.rawDownloadUrl}
                        download={currentAudit.remediation.rawDownloadFileName}
                        className="px-4 py-2.5 bg-white dark:bg-[#13192B] border border-[#0F8B7D]/40 dark:border-[#267A70]/60 hover:bg-[#F6F7FB] dark:hover:bg-[#1B233A] text-[#121629] dark:text-[#EFF3FB] text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <Download className="w-4 h-4 text-[#0F8B7D] dark:text-[#3FD4C2]" />
                        Descargar archivo suelto
                      </a>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#121629] dark:text-[#EFF3FB] leading-relaxed bg-white dark:bg-[#13192B] p-4 rounded-xl border border-[#0F8B7D]/20 dark:border-[#267A70]/40">
                  {currentAudit.remediation.appliedSummary}
                </p>

                {currentAudit.remediation.appliedChanges.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentAudit.remediation.appliedChanges.map((ch, idx) => (
                      <div
                        key={`${ch.filePath}-${idx}`}
                        className="p-4 rounded-xl bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] space-y-1.5"
                      >
                        <p className="font-mono-tabular text-xs font-bold text-[#2541B2] dark:text-[#849DFF] truncate">
                          {ch.filePath}
                        </p>
                        <p className="text-xs sm:text-sm text-[#121629] dark:text-[#EFF3FB] leading-relaxed">
                          {ch.summaryOfChanges}
                        </p>
                        {ch.fixedIssues.length > 0 && (
                          <p className="text-xs text-[#0F8B7D] dark:text-[#3FD4C2]">
                            Atendido: {ch.fixedIssues.join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* NEW: Original vs Improved Comparison + Web Research + Custom Merge */}
            {/* ================================================================= */}
            {activeVersion && (
              <div className="bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] rounded-2xl p-6 sm:p-8 space-y-7">
                {/* Header + Version Switcher */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF] inline-flex items-center gap-1.5">
                      <GitCompare className="w-4 h-4" />
                      Comparativa no destructiva · Tu idea original permanece intacta
                    </p>
                    <h4 className="font-display text-2xl font-extrabold text-[#121629] dark:text-[#EFF3FB]">
                      Idea Original vs. Propuesta Mejorada
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] rounded-xl w-fit">
                    {resolvedVersions.map((ver) => (
                      <button
                        key={ver.versionNumber}
                        type="button"
                        onClick={() => setActiveVersionNum(ver.versionNumber)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          ver.versionNumber === activeVersion.versionNumber
                            ? 'bg-[#121629] dark:bg-[#2541B2] text-white'
                            : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-[#EFF3FB]'
                        }`}
                      >
                        v{ver.versionNumber} · {ver.presetLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Side-by-Side Original vs Improved Overview */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Original Intact Column */}
                  <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#475069] dark:text-[#A8B3CF]">
                          Idea Original (Intacta)
                        </span>
                        <span className="text-[11px] font-semibold text-[#0F8B7D] dark:text-[#3FD4C2]">
                          Base protegida
                        </span>
                      </div>
                      <h5 className="font-display text-lg font-bold text-[#121629] dark:text-[#EFF3FB]">
                        {currentAudit.originalIdeaSnapshot?.title || currentAudit.title}
                      </h5>
                      <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#323A52] dark:text-[#CBD4EA] bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] rounded-xl p-4 leading-relaxed max-h-56 overflow-y-auto">
                        {originalRawText}
                      </pre>
                    </div>

                    {currentAudit.originalIdeaSnapshot?.weakPoints &&
                      currentAudit.originalIdeaSnapshot.weakPoints.length > 0 && (
                        <div className="pt-3 border-t border-[#E2E6F0] dark:border-[#283354]">
                          <p className="text-xs font-semibold text-[#E84E3C] dark:text-[#FF7868] mb-1.5">
                            Puntos a reforzar detectados en el original:
                          </p>
                          <ul className="space-y-1 text-xs text-[#475069] dark:text-[#A8B3CF]">
                            {currentAudit.originalIdeaSnapshot.weakPoints.map((wp, i) => (
                              <li key={i}>• {wp}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </div>

                  {/* Improved Proposal Column */}
                  <div className="bg-white dark:bg-[#13192B] border-2 border-[#2541B2]/35 dark:border-[#5D7DF2]/60 rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#2541B2] dark:text-[#849DFF]">
                          Versión Mejorada v{activeVersion.versionNumber} · {activeVersion.presetLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              activeVersion.improvedFullText,
                              `improved-v${activeVersion.versionNumber}`
                            )
                          }
                          className="px-2.5 py-1 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === `improved-v${activeVersion.versionNumber}` ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copiar
                            </>
                          )}
                        </button>
                      </div>
                      <h5 className="font-display text-lg font-bold text-[#121629] dark:text-[#EFF3FB]">
                        {activeVersion.headline}
                      </h5>
                      <p className="text-xs sm:text-sm font-medium text-[#121629] dark:text-[#EFF3FB] bg-[#EEF2FF] dark:bg-[#1B264B] border border-[#DCE3FA] dark:border-[#324584] rounded-xl p-3 leading-relaxed">
                        {activeVersion.elevatedConcept}
                      </p>
                      <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#121629] dark:text-[#EFF3FB] bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] rounded-xl p-4 leading-relaxed max-h-48 overflow-y-auto">
                        {activeVersion.improvedFullText}
                      </pre>
                    </div>
                  </div>
                </div>

                {/* What Web Research Contributed */}
                <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#0F8B7D] dark:text-[#3FD4C2]" />
                    <h5 className="font-display text-base font-bold text-[#121629] dark:text-[#EFF3FB]">
                      Qué aportó la investigación web a esta mejora
                    </h5>
                  </div>
                  <p className="text-sm text-[#323A52] dark:text-[#CBD4EA] leading-relaxed">
                    {activeVersion.webResearchSummary}
                  </p>
                  {activeVersion.webInsights.length > 0 && (
                    <ul className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {activeVersion.webInsights.map((insight, idx) => (
                        <li
                          key={idx}
                          className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] text-xs text-[#121629] dark:text-[#EFF3FB] leading-relaxed"
                        >
                          <span className="font-mono-tabular font-bold text-[#0F8B7D] dark:text-[#3FD4C2] mr-1.5">
                            0{idx + 1}.
                          </span>
                          {insight}
                        </li>
                      ))}
                    </ul>
                  )}
                  {activeVersion.webSources && activeVersion.webSources.length > 0 && (
                    <div className="pt-2 border-t border-[#EEF1F8] dark:border-[#242E4A] flex flex-wrap gap-3">
                      {activeVersion.webSources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2541B2] dark:text-[#849DFF] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span className="truncate max-w-[260px]">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {/* Change-by-Change Diff with Selective Checkboxes */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className="font-display text-lg font-bold text-[#121629] dark:text-[#EFF3FB]">
                        Cambios detallados — marca cuáles quieres conservar
                      </h5>
                      <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                        Selecciona solo las mejoras que encajen contigo para armar una versión personalizada sin modificar tu original.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setSelectedChangeIds(activeVersion.changes.map((c) => c.id))}
                        className="text-[#2541B2] dark:text-[#849DFF] hover:underline cursor-pointer"
                      >
                        Marcar todos
                      </button>
                      <span className="text-[#CBD2E6] dark:text-[#3A4668]">·</span>
                      <button
                        type="button"
                        onClick={() => setSelectedChangeIds([])}
                        className="text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-[#EFF3FB] cursor-pointer"
                      >
                        Desmarcar
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {activeVersion.changes.map((ch) => {
                      const isChecked = selectedChangeIds.includes(ch.id);
                      return (
                        <div
                          key={ch.id}
                          className={`rounded-2xl border p-4 sm:p-5 transition-colors bg-white dark:bg-[#13192B] ${
                            isChecked
                              ? 'border-[#2541B2] dark:border-[#5D7DF2]'
                              : 'border-[#E2E6F0] dark:border-[#2A3554] opacity-85'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                            <span className="font-display text-base font-bold text-[#121629] dark:text-[#EFF3FB]">
                              {ch.area}
                            </span>
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#121629] dark:text-[#EFF3FB] cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectedChange(ch.id)}
                                className="w-4 h-4 rounded border-[#CBD2E6] dark:border-[#3A4668] text-[#2541B2] focus:ring-[#2541B2]"
                              />
                              Conservar este cambio
                            </label>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                            <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354]">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475069] dark:text-[#A8B3CF] mb-1">
                                Antes (Original)
                              </p>
                              <p className="text-xs sm:text-sm text-[#323A52] dark:text-[#CBD4EA] leading-relaxed">
                                {ch.beforeText}
                              </p>
                            </div>
                            <div className="p-3 rounded-xl bg-[#EEF7F5]/60 dark:bg-[#102A29] border border-[#0F8B7D]/30 dark:border-[#267A70]/50">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F8B7D] dark:text-[#3FD4C2] mb-1 flex items-center gap-1">
                                Después (Propuesta)
                                <ArrowRight className="w-3 h-3" />
                              </p>
                              <p className="text-xs sm:text-sm text-[#121629] dark:text-[#EFF3FB] font-medium leading-relaxed">
                                {ch.afterText}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#475069] dark:text-[#A8B3CF]">
                            <p>
                              <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">Por qué mejora: </span>
                              {ch.changeReason}
                            </p>
                            <p>
                              <span className="font-semibold text-[#0F8B7D] dark:text-[#3FD4C2]">Aporte web: </span>
                              {ch.webContribution}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Version Builder (Non-destructive) */}
                <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className="font-display text-base font-bold text-[#121629] dark:text-[#EFF3FB] inline-flex items-center gap-2">
                        <SlidersHorizontal className="w-4 h-4 text-[#E84E3C] dark:text-[#FF7868]" />
                        Crear versión personalizada con los cambios elegidos
                      </h5>
                      <p className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-0.5">
                        Combina únicamente los {selectedChangeIds.length} cambios marcados sobre tu idea original (sin sobrescribirla).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <input
                      type="text"
                      value={customVersionName}
                      onChange={(e) => setCustomVersionName(e.target.value)}
                      placeholder="Nombre de esta mezcla (ej. Versión híbrida ligera)"
                      className="sm:col-span-4 px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#7B849E] dark:placeholder:text-[#6B789B]"
                    />
                    <input
                      type="text"
                      value={customVersionNote}
                      onChange={(e) => setCustomVersionNote(e.target.value)}
                      placeholder="Nota propia opcional (ej. mantener humor intacto)"
                      className="sm:col-span-5 px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#7B849E] dark:placeholder:text-[#6B789B]"
                    />
                    <button
                      type="button"
                      onClick={handleCreateCustomVersion}
                      disabled={creatingCustomVersion}
                      className="sm:col-span-3 px-4 py-2.5 bg-[#2541B2] hover:bg-[#1C3391] dark:hover:bg-[#3150CC] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {creatingCustomVersion ? 'Sintetizando...' : 'Crear versión personalizada'}
                    </button>
                  </div>

                  {customVersionError && (
                    <p className="text-xs text-rose-700 dark:text-rose-300">{customVersionError}</p>
                  )}

                  {customVersionsList.length > 0 && (
                    <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#283354] space-y-3">
                      <p className="text-xs font-semibold text-[#475069] dark:text-[#A8B3CF]">
                        Versiones personalizadas guardadas ({customVersionsList.length})
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {customVersionsList.map((cv) => (
                          <div
                            key={cv.id}
                            className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="font-display text-sm font-bold text-[#121629] dark:text-[#EFF3FB]">
                                  {cv.name}
                                </p>
                                <p className="text-[11px] text-[#475069] dark:text-[#A8B3CF]">
                                  Basada en original + {cv.selectedChangeIds.length} mejoras de v{cv.sourceVersionNumber}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyText(cv.synthesizedText, `cv-${cv.id}`)}
                                className="px-2.5 py-1 bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] hover:bg-[#EEF1F8] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB] text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === `cv-${cv.id}` ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#0F8B7D] dark:text-[#3FD4C2]" />
                                    Copiado
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    Copiar
                                  </>
                                )}
                              </button>
                            </div>
                            <pre className="whitespace-pre-wrap font-sans text-xs text-[#121629] dark:text-[#EFF3FB] bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] rounded-lg p-3 leading-relaxed max-h-44 overflow-y-auto">
                              {cv.synthesizedText}
                            </pre>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick Iterative Reformulation Bar */}
                <div className="bg-[#121629] dark:bg-[#1E2744] dark:border dark:border-[#34436D] text-white rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className="font-display text-lg font-bold inline-flex items-center gap-2">
                        <RefreshCw className={`w-4 h-4 text-[#E89B26] ${reformulating ? 'animate-spin' : ''}`} />
                        ¿No te convence todavía? Reformula con un toque rápido
                      </h5>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Genera una nueva propuesta iterativa (v{resolvedVersions.length + 1}) eligiendo una dirección o escribiendo un ajuste puntual.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {REFORMULATE_PRESET_META.map((preset) => {
                      const active = reformulatePreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleReformulate(preset.id)}
                          disabled={reformulating}
                          title={preset.hint}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#E84E3C] text-white'
                              : 'bg-white/10 hover:bg-white/20 text-slate-100'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={reformulateNote}
                      onChange={(e) => setReformulateNote(e.target.value)}
                      placeholder="Ajuste adicional opcional (ej. enfócala a partidas rápidas de 2 jugadores)..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E89B26]"
                    />
                    <button
                      type="button"
                      onClick={() => handleReformulate()}
                      disabled={reformulating}
                      className="px-5 py-2.5 bg-[#E89B26] hover:bg-[#D48918] disabled:opacity-60 text-[#121629] text-xs sm:text-sm font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`w-4 h-4 ${reformulating ? 'animate-spin' : ''}`} />
                      {reformulating ? 'Reformulando propuesta...' : 'Volver a mejorar / Reformular'}
                    </button>
                  </div>

                  {reformulateError && (
                    <p className="text-xs text-rose-300">{reformulateError}</p>
                  )}
                </div>
              </div>
            )}

            {/* Feedback + Expanded Deep Master Prompt with Comment Sub-Analysis & Live Search */}
            <div className="space-y-6">
              <div className="bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#121629] dark:text-[#EFF3FB]">
                  <FileCode2 className="w-5 h-5 text-[#2541B2] dark:text-[#849DFF]" />
                  <h4 className="font-display text-lg font-bold">Feedback completo del escaneo</h4>
                </div>
                <p className="text-sm text-[#121629] dark:text-[#EFF3FB] leading-relaxed">
                  {currentAudit.overallFeedback}
                </p>

                {currentAudit.strengths.length > 0 && (
                  <div className="pt-3 border-t border-[#E2E6F0] dark:border-[#283354]">
                    <p className="text-xs font-semibold text-[#0F8B7D] dark:text-[#3FD4C2] mb-2">
                      Puntos fuertes que debes conservar
                    </p>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 text-sm text-[#475069] dark:text-[#A8B3CF]">
                      {currentAudit.strengths.map((s, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-[#0F8B7D] dark:text-[#3FD4C2] font-bold">✓</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="bg-[#F6F7FB] dark:bg-[#1A2238] border-2 border-[#121629] dark:border-[#3E528C] rounded-2xl p-6 sm:p-7 space-y-5">
                {/* Header + Single-Block One-Click Copy */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#E84E3C] dark:text-[#FF7868]" />
                      <h4 className="font-display text-xl font-extrabold text-[#121629] dark:text-[#EFF3FB]">
                        Prompt Maestro Verificado (1 Solo Bloque Completo)
                      </h4>
                    </div>
                    <p className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-1">
                      Integra el subanálisis de tus comentarios, el trabajo directo de cada subagente y mejoras buscadas en línea en un único texto listo para copiar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyText(currentAudit.verifiedMasterPrompt, 'master')}
                    className="px-4 py-2.5 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedId === 'master' ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        ¡Todo el prompt copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copiar prompt completo
                      </>
                    )}
                  </button>
                </div>

                {/* Comment Sub-Analyzer & Online Search Input */}
                <form
                  onSubmit={handleRefineMasterPrompt}
                  className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label
                      htmlFor="refine-master-comment"
                      className="text-xs sm:text-sm font-bold text-[#121629] dark:text-[#EFF3FB] inline-flex items-center gap-2"
                    >
                      <Search className="w-4 h-4 text-[#2541B2] dark:text-[#849DFF]" />
                      Agrega un comentario o exigencia para profundizar el Prompt Maestro
                    </label>
                    {currentAudit.promptSubAnalysis && (
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#0F8B7D] dark:text-[#3FD4C2]">
                        Iteración #{currentAudit.promptSubAnalysis.iterationCount}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                    Incluso si escribes algo breve o vago (ej. «quiero que enganche más», «corrige fallos raros» o «hazlo más bonito y rápido»), nuestros subagentes lo subanalizarán, buscarán mejoras vigentes en internet y reescribirán el prompt completo arriba.
                  </p>

                  <div className="flex flex-col md:flex-row gap-3">
                    <textarea
                      id="refine-master-comment"
                      rows={2}
                      value={promptRefineComment}
                      onChange={(e) => setPromptRefineComment(e.target.value)}
                      placeholder="Escribe tu comentario o exigencia específica o vaga aquí..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#7B849E] dark:placeholder:text-[#6B789B] focus:outline-none focus:ring-2 focus:ring-[#2541B2]"
                    />
                    <button
                      type="submit"
                      disabled={refiningPrompt}
                      className="px-5 py-2.5 bg-[#2541B2] hover:bg-[#1C3391] dark:hover:bg-[#3150CC] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Send className={`w-4 h-4 ${refiningPrompt ? 'animate-pulse' : ''}`} />
                      {refiningPrompt
                        ? 'Subanalizando y buscando en línea...'
                        : 'Subanalizar, buscar y actualizar Prompt'}
                    </button>
                  </div>

                  {refinePromptError && (
                    <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{refinePromptError}</p>
                  )}
                </form>

                {/* Sub-Analysis & Specialist Subagent Work Breakdown */}
                {currentAudit.promptSubAnalysis && (
                  <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h5 className="font-display text-sm sm:text-base font-bold text-[#121629] dark:text-[#EFF3FB]">
                          Subanálisis, búsqueda en línea y aporte verificado de subagentes
                        </h5>
                        <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                          Todo este desglose ya quedó compilado dentro del Prompt Maestro de abajo.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowSubAnalysisDetails((v) => !v)}
                        className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF] hover:underline cursor-pointer shrink-0"
                      >
                        {showSubAnalysisDetails ? 'Ocultar desglose' : 'Ver desglose'}
                      </button>
                    </div>

                    {showSubAnalysisDetails && (
                      <SubAnalysisBreakdown analysis={currentAudit.promptSubAnalysis} />
                    )}
                  </div>
                )}

                {/* Unified Single-Text Prompt Display */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#475069] dark:text-[#A8B3CF]">
                    <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">
                      Texto único completo (secciones [1] a [6] listas para pegar en cualquier IA)
                    </span>
                    <span className="font-mono-tabular">
                      {currentAudit.verifiedMasterPrompt.length} caracteres
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#121629] dark:text-[#EFF3FB] bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] rounded-xl p-4 sm:p-5 leading-relaxed max-h-[26rem] overflow-y-auto">
                    {currentAudit.verifiedMasterPrompt}
                  </pre>
                </div>

                <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                  {currentAudit.promptVerificationNotes}
                </p>
              </div>
            </div>

            {/* Findings List with Status Tracker + Per-Finding AI Deep-Dive */}
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h4 className="font-display text-xl font-bold text-[#121629] dark:text-[#EFF3FB]">
                    Hallazgos y mejoras detectadas ({currentAudit.findings.length})
                  </h4>
                  <p className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-0.5">
                    Cambia el estado de cada hallazgo para dar seguimiento continuo a tu proyecto.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F3F9] dark:bg-[#1B233A] rounded-xl w-fit">
                  {(
                    [
                      { value: 'all', label: 'Todos' },
                      { value: 'pendiente', label: 'Pendientes' },
                      { value: 'en_curso', label: 'En curso' },
                      { value: 'resuelto', label: 'Resueltos' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        statusFilter === tab.value
                          ? 'bg-white dark:bg-[#2541B2] text-[#121629] dark:text-white shadow-2xs'
                          : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-[#EFF3FB]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {filteredFindings.map((finding) => {
                  const isDeepDiveOpen = Boolean(expandedDeepDiveIds[finding.id]);
                  const isLoadingThis = loadingDeepDiveId === finding.id;

                  return (
                    <article
                      key={finding.id}
                      className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
                        finding.status === 'resuelto'
                          ? 'bg-[#F6F7FB]/70 dark:bg-[#141D30] border-[#DCE5E2] dark:border-[#244743]'
                          : 'bg-white dark:bg-[#13192B] border-[#E2E6F0] dark:border-[#2A3554]'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475069] dark:text-[#A8B3CF]">
                            <span className="font-semibold text-[#2541B2] dark:text-[#849DFF]">{finding.agentName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{CATEGORY_LABELS[finding.category] || finding.category}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                finding.severity === 'alta'
                                  ? 'font-semibold text-[#E84E3C] dark:text-[#FF7868]'
                                  : 'text-[#475069] dark:text-[#A8B3CF]'
                              }
                            >
                              {SEVERITY_LABELS[finding.severity] || finding.severity}
                            </span>
                          </div>

                          <h5
                            className={`font-display text-lg font-bold ${
                              finding.status === 'resuelto'
                                ? 'text-[#475069] dark:text-[#8E9AB9] line-through'
                                : 'text-[#121629] dark:text-[#EFF3FB]'
                            }`}
                          >
                            {finding.title}
                          </h5>

                          <p className="text-sm text-[#475069] dark:text-[#A8B3CF] leading-relaxed">{finding.summary}</p>
                          <p className="text-sm font-medium text-[#121629] dark:text-[#EFF3FB] bg-[#F6F7FB] dark:bg-[#1A2238] px-3.5 py-2.5 rounded-xl border border-[#E2E6F0] dark:border-[#283354]">
                            Acción recomendada: {finding.recommendation}
                          </p>
                        </div>

                        {/* Persistent Status Segmented Control + AI Detail Action */}
                        <div className="flex flex-col items-stretch sm:items-end gap-2.5 shrink-0">
                          <div
                            className="inline-grid grid-cols-3 gap-1 p-1 bg-[#F1F3F9] dark:bg-[#1B233A] rounded-xl"
                            role="group"
                            aria-label={`Estado de ${finding.title}`}
                          >
                            {STATUS_OPTIONS.map((opt) => {
                              const active = finding.status === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    handleStatusChange(currentAudit.id, finding.id, opt.value)
                                  }
                                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                                    active
                                      ? opt.value === 'resuelto'
                                        ? 'bg-[#0F8B7D] text-white'
                                        : opt.value === 'en_curso'
                                          ? 'bg-[#2541B2] text-white'
                                          : 'bg-[#121629] dark:bg-[#32406A] text-white'
                                      : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-[#EFF3FB]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRequestDeepDive(currentAudit, finding)}
                            disabled={isLoadingThis}
                            className="px-3.5 py-2 text-xs font-semibold text-[#121629] dark:text-[#EFF3FB] bg-[#F1F3F9] dark:bg-[#1B233A] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] border border-[#E2E6F0] dark:border-[#2A3554] rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#E84E3C] dark:text-[#FF7868]" />
                            {isLoadingThis
                              ? 'Generando explicación...'
                              : finding.deepDive
                                ? isDeepDiveOpen
                                  ? 'Ocultar explicación y prompt'
                                  : 'Ver explicación y prompt'
                                : 'Explicación y prompt específico'}
                          </button>
                        </div>
                      </div>

                      {/* Deep-Dive Expansion */}
                      {finding.deepDive && isDeepDiveOpen && (
                        <div className="mt-4 pt-4 border-t border-[#E2E6F0] dark:border-[#283354] grid grid-cols-1 lg:grid-cols-12 gap-4">
                          <div className="lg:col-span-6 space-y-2.5">
                            <p className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF]">
                              Explicación detallada y pasos de implementación
                            </p>
                            <p className="text-sm text-[#121629] dark:text-[#EFF3FB] leading-relaxed">
                              {finding.deepDive.detailedExplanation}
                            </p>
                            <ol className="space-y-1.5 text-xs sm:text-sm text-[#475069] dark:text-[#A8B3CF] list-decimal list-inside">
                              {finding.deepDive.implementationSteps.map((st, idx) => (
                                <li key={idx}>{st}</li>
                              ))}
                            </ol>
                          </div>

                          <div className="lg:col-span-6 bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] rounded-xl p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#121629] dark:text-[#EFF3FB]">
                                Prompt específico para este hallazgo
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyText(
                                    finding.deepDive!.implementationPrompt,
                                    `finding-${finding.id}`
                                  )
                                }
                                className="px-2.5 py-1 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                {copiedId === `finding-${finding.id}` ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-400" />
                                    Copiado
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    Copiar prompt
                                  </>
                                )}
                              </button>
                            </div>
                            <pre className="whitespace-pre-wrap font-sans text-xs text-[#121629] dark:text-[#EFF3FB] bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] rounded-lg p-3 leading-relaxed">
                              {finding.deepDive.implementationPrompt}
                            </pre>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function SubAnalysisBreakdown({ analysis }: { analysis: PromptSubAnalysis }) {
  return (
    <div className="space-y-4 pt-3 border-t border-[#E2E6F0] dark:border-[#283354]">
      {/* Detected Intent from User Comment */}
      <div className="p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#2541B2] dark:text-[#849DFF]">
          Subanálisis de tu exigencia: «{analysis.originalComment}»
        </p>
        <p className="text-xs sm:text-sm text-[#121629] dark:text-[#EFF3FB] font-medium leading-relaxed">
          {analysis.detectedIntent}
        </p>
      </div>

      {/* Resolved Ambiguities + Unpacked Specs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-2">
          <p className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB]">
            Ambigüedades aclaradas y decisiones fijadas
          </p>
          <ul className="space-y-1.5 text-xs text-[#323A52] dark:text-[#CBD4EA] leading-relaxed">
            {analysis.resolvedAmbiguities.map((item, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="font-mono-tabular font-bold text-[#E84E3C] dark:text-[#FF7868]">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-2">
          <p className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB]">
            Sub-requisitos 100% específicos extraídos
          </p>
          <ul className="space-y-1.5 text-xs text-[#323A52] dark:text-[#CBD4EA] leading-relaxed">
            {analysis.unpackedSpecifications.map((spec, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="font-bold text-[#0F8B7D] dark:text-[#3FD4C2]">✓</span>
                <span>{spec}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Subagent Contributions inside the Prompt */}
      {analysis.subagentContributions.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB]">
            Trabajo de cada subagente integrado dentro del Prompt Maestro
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {analysis.subagentContributions.map((sub, idx) => (
              <div
                key={`${sub.agentName}-${idx}`}
                className="p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2541B2] dark:text-[#849DFF]">{sub.agentName}</span>
                  <span className="text-[11px] font-medium text-[#475069] dark:text-[#A8B3CF]">{sub.focusArea}</span>
                </div>
                <p className="text-xs text-[#121629] dark:text-[#EFF3FB] leading-relaxed">{sub.concreteOutput}</p>
                <p className="text-[11px] text-[#0F8B7D] dark:text-[#3FD4C2] font-medium">
                  Impacto verificado: {sub.impactCheck}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Online Improvements & Grounding Sources */}
      {analysis.webImprovementFindings.length > 0 && (
        <div className="p-4 rounded-xl bg-[#EEF7F5]/65 dark:bg-[#102A29] border border-[#0F8B7D]/30 dark:border-[#267A70]/50 space-y-2.5">
          <p className="text-xs font-bold text-[#0F8B7D] dark:text-[#3FD4C2] inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            Mejoras actuales investigadas en línea
          </p>
          <ul className="space-y-1.5 text-xs text-[#121629] dark:text-[#EFF3FB] leading-relaxed">
            {analysis.webImprovementFindings.map((finding, idx) => (
              <li key={idx}>• {finding}</li>
            ))}
          </ul>
          {analysis.webSources.length > 0 && (
            <div className="pt-2 border-t border-[#0F8B7D]/20 dark:border-[#267A70]/40 flex flex-wrap gap-3">
              {analysis.webSources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2541B2] dark:text-[#849DFF] hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span className="truncate max-w-[260px]">{src.title}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Impact Verification Summary */}
      <p className="text-xs font-medium text-[#0F8B7D] dark:text-[#3FD4C2] bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] rounded-xl px-3.5 py-2.5">
        {analysis.impactVerificationReport}
      </p>
    </div>
  );
}

