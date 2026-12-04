import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCode2,
  Layers,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wand2,
  Wrench,
} from 'lucide-react';
import type {
  FindingCategory,
  FindingSeverity,
  FindingStatus,
  IdeaPackage,
  ImprovementAudit,
  ImprovementFinding,
} from '../types';
import {
  buildStaticFindingDeepDive,
  buildStaticImprovementAudit,
  buildStaticRemediationZip,
  isStaticPagesHost,
} from '../utils/staticFallback';

interface ImproveSectionProps {
  prefilledIdea: IdeaPackage | null;
  onClearPrefilledIdea: () => void;
}

const LOCAL_STORAGE_KEY = 'zaravia_audits_v1';

const PIPELINE_STEPS = [
  { name: 'Detector de Contenido', role: 'Identifica código, texto, imagen, audio o paquete' },
  { name: 'Inspector de Errores y Mantenimiento', role: 'Busca fallos técnicos, huecos y deuda' },
  { name: 'Director de Diseño e Identidad', role: 'Refuerza estilo propio, UX y estética' },
  { name: 'Estratega de Mecánica y Producto', role: 'Pulimenta reglas, ritmo y propuesta de valor' },
  { name: 'Verificador de Prompt Especializado', role: 'Audita y calibra el prompt maestro final' },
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
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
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
  const [projectFile, setProjectFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [activeAgentIdx, setActiveAgentIdx] = useState(0);
  const [scanError, setScanError] = useState('');

  const [applyingFixesId, setApplyingFixesId] = useState<string | null>(null);
  const [applyError, setApplyError] = useState('');

  const [statusFilter, setStatusFilter] = useState<'all' | FindingStatus>('all');
  const [loadingDeepDiveId, setLoadingDeepDiveId] = useState<string | null>(null);
  const [expandedDeepDiveIds, setExpandedDeepDiveIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Keep references to uploaded browser files for static mode remediation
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
    }, 650);
    return () => window.clearInterval(timer);
  }, [scanning]);

  useEffect(() => {
    let active = true;
    async function loadServerAudits() {
      if (isStaticPagesHost()) return;
      try {
        const res = await fetch('/api/improve');
        if (!res.ok) return;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;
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
    setScanning(true);
    setActiveAgentIdx(0);

    try {
      const fileForStatic = projectFile;

      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 600));
        const fallbackAudit = buildStaticImprovementAudit({
          projectTitle,
          ideaText,
          fileName: projectFile?.name,
        });
        if (fileForStatic) {
          fallbackAudit.hasUploadedFile = true;
          uploadedFilesMapRef.current.set(fallbackAudit.id, fileForStatic);
        }
        commitAuditsUpdate((prev) => [fallbackAudit, ...prev]);
        setSelectedAuditId(fallbackAudit.id);
        setProjectFile(null);
        onClearPrefilledIdea();
        return;
      }

      const formData = new FormData();
      formData.append('projectTitle', projectTitle);
      formData.append('ideaText', ideaText);
      if (projectFile) {
        formData.append('projectFile', projectFile);
      }

      const res = await fetch('/api/improve/analyze', {
        method: 'POST',
        body: formData,
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const fallbackAudit = buildStaticImprovementAudit({
          projectTitle,
          ideaText,
          fileName: projectFile?.name,
        });
        if (fileForStatic) {
          fallbackAudit.hasUploadedFile = true;
          uploadedFilesMapRef.current.set(fallbackAudit.id, fileForStatic);
        }
        commitAuditsUpdate((prev) => [fallbackAudit, ...prev]);
        setSelectedAuditId(fallbackAudit.id);
        setProjectFile(null);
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
      setProjectFile(null);
      onClearPrefilledIdea();
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Error al escanear tu proyecto.');
    } finally {
      setScanning(false);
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

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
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
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json') || !res.ok) {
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

  return (
    <section id="mejorar" className="py-12 sm:py-16 border-b border-[#E2E6F0] bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
        {/* Header */}
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-[#E84E3C] mb-2">
            Auditoría multiagente de refuerzo, mantenimiento e identidad
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121629] [text-wrap:balance]">
            Laboratorio para Mejorar Tu Idea o Proyecto
          </h2>
          <p className="text-base text-[#475069] mt-2">
            Envía una idea vaga, código fuente, un archivo .zip o un boceto. Cinco subagentes detectan el formato, escanean mejoras necesarias (errores, diseño, estrategia e identidad), verifican un prompt maestro y, si subiste un archivo o .zip, pueden generar las correcciones aplicadas y devolverte el paquete listo.
          </p>
        </div>

        {/* Submission Form + Subagent Pipeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAnalyzeSubmit}
            className="lg:col-span-7 bg-[#F6F7FB] border border-[#E2E6F0] rounded-2xl p-6 sm:p-7 space-y-4"
          >
            <div>
              <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="imp-title">
                Nombre de tu proyecto o idea
              </label>
              <input
                id="imp-title"
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="Ej. Solvanya v0.2, Mi cómic costero, Prototipo de plataforma..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E6F0] text-sm text-[#121629]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="imp-text">
                Describe tu idea, problema actual o pega código / notas
              </label>
              <textarea
                id="imp-text"
                rows={5}
                value={ideaText}
                onChange={(e) => setIdeaText(e.target.value)}
                placeholder="Cuéntanos qué quieres construir, qué falla o qué se siente genérico todavía..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E6F0] text-sm text-[#121629]"
              />
            </div>

            <label
              htmlFor="imp-file"
              className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border-2 border-dashed border-[#CBD2E6] bg-white hover:bg-[#EEF1F8] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <UploadCloud className="w-6 h-6 text-[#2541B2] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#121629] truncate">
                    {projectFile ? projectFile.name : 'Adjuntar archivo, código o proyecto (.zip)'}
                  </p>
                  <p className="text-xs text-[#475069]">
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
                  className="text-xs font-semibold text-[#E84E3C] hover:underline shrink-0"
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

            {scanError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {scanError}
              </div>
            )}

            <button
              type="submit"
              disabled={scanning}
              className="w-full py-3.5 px-6 bg-[#121629] hover:bg-[#1E2440] disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wrench className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Escaneando con 5 subagentes...' : 'Escanear y mejorar con subagentes'}
            </button>
          </form>

          {/* Subagent Pipeline Panel */}
          <div className="lg:col-span-5 bg-[#F6F7FB] border border-[#E2E6F0] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#121629]">
                Escuadrón de subagentes auditores
              </h3>
              <span className="text-xs font-semibold text-[#2541B2]">
                {scanning ? 'Análisis activo' : 'En espera'}
              </span>
            </div>

            <div className="divide-y divide-[#E2E6F0]">
              {PIPELINE_STEPS.map((step, idx) => {
                const liveReport = currentAudit?.subAgents.find(
                  (s) => s.agentName === step.name
                );
                const isRunningThis = scanning && activeAgentIdx === idx;
                return (
                  <div key={step.name} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#121629]">{step.name}</p>
                      <p className="text-xs text-[#475069]">{step.role}</p>
                    </div>
                    <span
                      className={`font-mono-tabular text-xs shrink-0 pt-0.5 ${
                        isRunningThis
                          ? 'text-[#E84E3C] font-bold'
                          : liveReport
                            ? 'text-[#0F8B7D] font-semibold'
                            : 'text-[#475069]'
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
              <div className="pt-3 border-t border-[#E2E6F0]">
                <label className="block text-xs font-semibold text-[#475069] mb-1.5" htmlFor="audit-history-select">
                  Historial guardado ({audits.length})
                </label>
                <select
                  id="audit-history-select"
                  value={currentAudit?.id ?? ''}
                  onChange={(e) => setSelectedAuditId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E6F0] text-xs font-semibold text-[#121629]"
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
          <div className="space-y-8 pt-4 border-t border-[#E2E6F0]">
            {/* Detection + Progress Summary Strip */}
            <div className="bg-[#121629] text-white rounded-2xl p-6 sm:p-7 flex flex-col gap-5">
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
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
                {applyError}
              </div>
            )}

            {/* Complete Remediation Feedback & Download Card */}
            {currentAudit.remediation && (
              <div className="bg-[#EEF7F5] border border-[#0F8B7D]/40 rounded-2xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#0F8B7D]">
                      Correcciones aplicadas y empaquetadas
                    </p>
                    <h4 className="font-display text-xl font-bold text-[#121629]">
                      Resumen completo de cambios aplicados
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={currentAudit.remediation.downloadUrl}
                      download={currentAudit.remediation.downloadFileName}
                      className="px-4 py-2.5 bg-[#121629] hover:bg-[#1E2440] text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      Descargar .zip corregido
                    </a>
                    {currentAudit.remediation.rawDownloadUrl && (
                      <a
                        href={currentAudit.remediation.rawDownloadUrl}
                        download={currentAudit.remediation.rawDownloadFileName}
                        className="px-4 py-2.5 bg-white border border-[#0F8B7D]/40 hover:bg-[#F6F7FB] text-[#121629] text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <Download className="w-4 h-4 text-[#0F8B7D]" />
                        Descargar archivo suelto
                      </a>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#121629] leading-relaxed bg-white p-4 rounded-xl border border-[#0F8B7D]/20">
                  {currentAudit.remediation.appliedSummary}
                </p>

                {currentAudit.remediation.appliedChanges.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentAudit.remediation.appliedChanges.map((ch, idx) => (
                      <div
                        key={`${ch.filePath}-${idx}`}
                        className="p-4 rounded-xl bg-white border border-[#E2E6F0] space-y-1.5"
                      >
                        <p className="font-mono-tabular text-xs font-bold text-[#2541B2] truncate">
                          {ch.filePath}
                        </p>
                        <p className="text-xs sm:text-sm text-[#121629] leading-relaxed">
                          {ch.summaryOfChanges}
                        </p>
                        {ch.fixedIssues.length > 0 && (
                          <p className="text-xs text-[#0F8B7D]">
                            Atendido: {ch.fixedIssues.join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Feedback + Verified Master Prompt */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 bg-[#F6F7FB] border border-[#E2E6F0] rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#121629]">
                  <FileCode2 className="w-5 h-5 text-[#2541B2]" />
                  <h4 className="font-display text-lg font-bold">Feedback completo del escaneo</h4>
                </div>
                <p className="text-sm text-[#121629] leading-relaxed">
                  {currentAudit.overallFeedback}
                </p>

                {currentAudit.strengths.length > 0 && (
                  <div className="pt-3 border-t border-[#E2E6F0]">
                    <p className="text-xs font-semibold text-[#0F8B7D] mb-2">
                      Puntos fuertes que debes conservar
                    </p>
                    <ul className="space-y-1.5 text-sm text-[#475069]">
                      {currentAudit.strengths.map((s, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-[#0F8B7D] font-bold">✓</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 bg-[#F6F7FB] border border-[#121629] rounded-2xl p-6 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#E84E3C]" />
                    <h4 className="font-display text-lg font-bold text-[#121629]">
                      Prompt Maestro Verificado
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyText(currentAudit.verifiedMasterPrompt, 'master')}
                    className="px-3 py-1.5 bg-[#121629] hover:bg-[#1E2440] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'master' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar prompt maestro
                      </>
                    )}
                  </button>
                </div>

                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#121629] bg-white border border-[#E2E6F0] rounded-xl p-4 leading-relaxed max-h-64 overflow-y-auto">
                  {currentAudit.verifiedMasterPrompt}
                </pre>

                <p className="text-xs text-[#475069]">
                  {currentAudit.promptVerificationNotes}
                </p>
              </div>
            </div>

            {/* Findings List with Status Tracker + Per-Finding AI Deep-Dive */}
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h4 className="font-display text-xl font-bold text-[#121629]">
                    Hallazgos y mejoras detectadas ({currentAudit.findings.length})
                  </h4>
                  <p className="text-xs text-[#475069] mt-0.5">
                    Cambia el estado de cada hallazgo para dar seguimiento continuo a tu proyecto.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F3F9] rounded-xl w-fit">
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
                          ? 'bg-white text-[#121629] shadow-2xs'
                          : 'text-[#475069] hover:text-[#121629]'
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
                          ? 'bg-[#F6F7FB]/70 border-[#DCE5E2]'
                          : 'bg-white border-[#E2E6F0]'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475069]">
                            <span className="font-semibold text-[#2541B2]">{finding.agentName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{CATEGORY_LABELS[finding.category] || finding.category}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                finding.severity === 'alta'
                                  ? 'font-semibold text-[#E84E3C]'
                                  : 'text-[#475069]'
                              }
                            >
                              {SEVERITY_LABELS[finding.severity] || finding.severity}
                            </span>
                          </div>

                          <h5
                            className={`font-display text-lg font-bold ${
                              finding.status === 'resuelto'
                                ? 'text-[#475069] line-through'
                                : 'text-[#121629]'
                            }`}
                          >
                            {finding.title}
                          </h5>

                          <p className="text-sm text-[#475069] leading-relaxed">{finding.summary}</p>
                          <p className="text-sm font-medium text-[#121629] bg-[#F6F7FB] px-3.5 py-2.5 rounded-xl border border-[#E2E6F0]">
                            Acción recomendada: {finding.recommendation}
                          </p>
                        </div>

                        {/* Persistent Status Segmented Control + AI Detail Action */}
                        <div className="flex flex-col items-stretch sm:items-end gap-2.5 shrink-0">
                          <div
                            className="inline-grid grid-cols-3 gap-1 p-1 bg-[#F1F3F9] rounded-xl"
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
                                          : 'bg-[#121629] text-white'
                                      : 'text-[#475069] hover:text-[#121629]'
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
                            className="px-3.5 py-2 text-xs font-semibold text-[#121629] bg-[#F1F3F9] hover:bg-[#E5E9F4] border border-[#E2E6F0] rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#E84E3C]" />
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
                        <div className="mt-4 pt-4 border-t border-[#E2E6F0] grid grid-cols-1 lg:grid-cols-12 gap-4">
                          <div className="lg:col-span-6 space-y-2.5">
                            <p className="text-xs font-semibold text-[#2541B2]">
                              Explicación detallada y pasos de implementación
                            </p>
                            <p className="text-sm text-[#121629] leading-relaxed">
                              {finding.deepDive.detailedExplanation}
                            </p>
                            <ol className="space-y-1.5 text-xs sm:text-sm text-[#475069] list-decimal list-inside">
                              {finding.deepDive.implementationSteps.map((st, idx) => (
                                <li key={idx}>{st}</li>
                              ))}
                            </ol>
                          </div>

                          <div className="lg:col-span-6 bg-[#F6F7FB] border border-[#E2E6F0] rounded-xl p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#121629]">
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
                                className="px-2.5 py-1 bg-[#121629] hover:bg-[#1E2440] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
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
                            <pre className="whitespace-pre-wrap font-sans text-xs text-[#121629] bg-white border border-[#E2E6F0] rounded-lg p-3 leading-relaxed">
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
