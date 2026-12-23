import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  CopyPlus,
  Database,
  History,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PropertyRecord } from '../types';
import { calculateAntiguedad } from '../utils/antiguedad';

export interface MetaPropertySummary {
  codigo: string;
  tipoInmueble: string;
  operacion: string;
  distritoUbicacion: string;
  precioMoneda: string;
  areas: string;
  dormitorios: string;
  banos: string;
  estacionamientos: string;
  antiguedad: string;
  mantenimiento: string;
  equipamiento: string;
  areasComunes: string;
  beneficiosUbicacion: string;
  condiciones: string;
  diferenciadores: string;
}

export interface MetaCampaignRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  codigo: string;
  tipoInmueble: string;
  operacion: string;
  distrito: string;
  precio: string;
  url: string;
  tone: string;
  useEmojis: boolean;
  summary: MetaPropertySummary;
  rawDescription: string;
  primaryTexts: string[];
  headlines: string[];
  descriptions: string[];
  recommendedCTA: string;
  repoPath?: string;
  sha?: string;
}

export interface MetaAdsWindowHandle {
  loadFromAppProperty: (data: {
    summary: Partial<MetaPropertySummary>;
    rawDescription: string;
    url?: string;
  }) => void;
}

interface MetaAdsWindowProps {
  records: PropertyRecord[];
  onStatusChange?: (status: 'idle' | 'loading' | 'ready') => void;
}

const EMPTY_SUMMARY: MetaPropertySummary = {
  codigo: '',
  tipoInmueble: '',
  operacion: '',
  distritoUbicacion: '',
  precioMoneda: '',
  areas: '',
  dormitorios: '',
  banos: '',
  estacionamientos: '',
  antiguedad: '',
  mantenimiento: '',
  equipamiento: '',
  areasComunes: '',
  beneficiosUbicacion: '',
  condiciones: '',
  diferenciadores: '',
};

const TONES = [
  'Profesional y persuasivo',
  'Profesional',
  'Persuasivo',
  'Exclusivo o premium',
  'Directo y comercial',
  'Emocional',
];

const APPROACH_LABELS = [
  '1. Ubicación y estilo de vida',
  '2. Comodidad y características del inmueble',
  '3. Oportunidad comercial y precio',
  '4. Beneficios y atributos diferenciadores',
  '5. Enfoque comercial directo a conversión',
];

const SUMMARY_FIELDS: Array<{ key: keyof MetaPropertySummary; label: string }> = [
  { key: 'codigo', label: 'Código del inmueble' },
  { key: 'tipoInmueble', label: 'Tipo de inmueble' },
  { key: 'operacion', label: 'Operación (Venta/Alquiler)' },
  { key: 'distritoUbicacion', label: 'Distrito y ubicación' },
  { key: 'precioMoneda', label: 'Precio y moneda' },
  { key: 'areas', label: 'Área terreno / construida' },
  { key: 'dormitorios', label: 'Dormitorios' },
  { key: 'banos', label: 'Baños' },
  { key: 'estacionamientos', label: 'Estacionamientos' },
  { key: 'antiguedad', label: 'Antigüedad' },
  { key: 'mantenimiento', label: 'Mantenimiento' },
  { key: 'equipamiento', label: 'Equipamiento' },
  { key: 'areasComunes', label: 'Áreas comunes' },
  { key: 'beneficiosUbicacion', label: 'Beneficios de ubicación' },
  { key: 'condiciones', label: 'Condiciones / restricciones' },
  { key: 'diferenciadores', label: 'Atributos diferenciadores' },
];

const LOCAL_CAMPAIGNS_KEY = 'meta_ads_campaigns_v1';

const MetaAdsWindow = forwardRef<MetaAdsWindowHandle, MetaAdsWindowProps>(
  function MetaAdsWindow({ records, onStatusChange }, ref) {
    const [selectedHistoryId, setSelectedHistoryId] = useState('');
    const [rawDescription, setRawDescription] = useState('');
    const [summary, setSummary] = useState<MetaPropertySummary>(EMPTY_SUMMARY);
    const [tone, setTone] = useState('Profesional y persuasivo');
    const [useEmojis, setUseEmojis] = useState(false);

    const [isGenerating, setIsGenerating] = useState(false);
    const [regenKey, setRegenKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const [primaryTexts, setPrimaryTexts] = useState<string[]>([]);
    const [headlines, setHeadlines] = useState<string[]>([]);
    const [descriptions, setDescriptions] = useState<string[]>([]);
    const [recommendedCTA, setRecommendedCTA] = useState<string>('');

    const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
    const [activeRepoPath, setActiveRepoPath] = useState<string | undefined>(undefined);
    const [activeSha, setActiveSha] = useState<string | undefined>(undefined);
    const [campaigns, setCampaigns] = useState<MetaCampaignRecord[]>([]);
    const [isSavingCampaign, setIsSavingCampaign] = useState(false);
    const [saveNotice, setSaveNotice] = useState<string | null>(null);
    const [showHistory, setShowHistory] = useState(false);
    const [historySearch, setHistorySearch] = useState('');
    const [showSummaryFields, setShowSummaryFields] = useState(true);

    useEffect(() => {
      void loadCampaigns();
    }, []);

    useImperativeHandle(ref, () => ({
      loadFromAppProperty: (data) => {
        setSummary((prev) => ({
          ...EMPTY_SUMMARY,
          ...prev,
          ...Object.fromEntries(
            Object.entries(data.summary).filter(([, v]) => Boolean(v))
          ),
        }));
        if (data.rawDescription) setRawDescription(data.rawDescription);
        setError(null);
      },
    }));

    function handleSelectHistoryRecord(recordId: string) {
      setSelectedHistoryId(recordId);
      const rec = records.find((r) => r.id === recordId);
      if (!rec) return;

      const areaParts = [
        rec.areaTotal ? `Total: ${rec.areaTotal} m²` : null,
        rec.areaTechada ? `Techada: ${rec.areaTechada} m²` : null,
        rec.areaLibre ? `Libre: ${rec.areaLibre} m²` : null,
      ].filter(Boolean);

      const condParts = [
        rec.mascotas ? `Mascotas: ${rec.mascotas}` : null,
        rec.cuartoBanoServicio ? `Cuarto y baño de servicio: ${rec.cuartoBanoServicio}` : null,
        rec.piso ? `Piso: ${rec.piso}` : null,
        rec.ascensores ? `Ascensores: ${rec.ascensores}` : null,
        rec.estadoAmoblado
          ? `Amoblado: ${rec.estadoAmoblado}${rec.amobladoDetalle ? ` (${rec.amobladoDetalle})` : ''}`
          : null,
      ].filter(Boolean);

      setSummary({
        ...EMPTY_SUMMARY,
        codigo: rec.adId || '',
        tipoInmueble: rec.tipoInmueble || rec.metadata?.tipoInmueble || '',
        operacion: rec.operacion || rec.metadata?.operacion || '',
        distritoUbicacion: rec.district || rec.metadata?.distrito || '',
        precioMoneda: rec.precio
          ? `${rec.moneda === 'PEN' ? 'S/' : 'USD'} ${rec.precio}`
          : '',
        areas: areaParts.join(' · ') || rec.metadata?.areaTotal || '',
        dormitorios: rec.habitaciones || rec.metadata?.habitaciones || '',
        banos: rec.banos || rec.metadata?.banos || '',
        estacionamientos: rec.cocheras || rec.metadata?.cocheras || '',
        antiguedad:
          calculateAntiguedad(rec.anioConstruccion || rec.antiguedad).label || '',
        areasComunes:
          rec.tieneAreasComunes === 'Sí'
            ? rec.areasComunesDetalle || 'Sí'
            : rec.tieneAreasComunes || '',
        condiciones: condParts.join(' · '),
      });
      setRawDescription(rec.plainText || rec.rawInput || '');
      setError(null);
    }

    async function loadCampaigns() {
      try {
        const res = await fetch('/api/meta-campaigns', { credentials: 'include' });
        if (res.ok) {
          const data = (await res.json()) as { campaigns?: MetaCampaignRecord[] };
          if (data.campaigns) {
            setCampaigns(data.campaigns);
            localStorage.setItem(LOCAL_CAMPAIGNS_KEY, JSON.stringify(data.campaigns));
            return;
          }
        }
      } catch {
        // fallback below
      }
      try {
        const cached = localStorage.getItem(LOCAL_CAMPAIGNS_KEY);
        if (cached) setCampaigns(JSON.parse(cached) as MetaCampaignRecord[]);
      } catch {
        setCampaigns([]);
      }
    }

    async function handleGenerateCampaign() {
      setError(null);
      setSaveNotice(null);
      setIsGenerating(true);
      onStatusChange?.('loading');

      try {
        const res = await fetch('/api/meta-ads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            action: 'generate',
            summary,
            rawDescription,
            tone,
            useEmojis,
          }),
        });
        const data = (await res.json()) as {
          primaryTexts?: string[];
          headlines?: string[];
          descriptions?: string[];
          recommendedCTA?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Error al generar la campaña.');
        }
        setPrimaryTexts(data.primaryTexts || []);
        setHeadlines(data.headlines || []);
        setDescriptions(data.descriptions || []);
        setRecommendedCTA(data.recommendedCTA || 'Enviar mensaje de WhatsApp');
        onStatusChange?.('ready');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error generando campaña.');
        onStatusChange?.('idle');
      } finally {
        setIsGenerating(false);
      }
    }

    async function handleRegenerateItem(
      field: 'primaryTexts' | 'headlines' | 'descriptions',
      index: number
    ) {
      const key = `${field}-${index}`;
      setRegenKey(key);
      setError(null);
      const currentList =
        field === 'primaryTexts'
          ? primaryTexts
          : field === 'headlines'
          ? headlines
          : descriptions;

      try {
        const res = await fetch('/api/meta-ads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            action: 'regenerate_item',
            summary,
            rawDescription,
            tone,
            useEmojis,
            field,
            index,
            existingItems: currentList,
          }),
        });
        const data = (await res.json()) as { value?: string; error?: string };
        if (!res.ok || !data.value) {
          throw new Error(data.error || 'No se pudo regenerar.');
        }
        if (field === 'primaryTexts') {
          setPrimaryTexts((prev) => prev.map((v, i) => (i === index ? data.value! : v)));
        } else if (field === 'headlines') {
          setHeadlines((prev) => prev.map((v, i) => (i === index ? data.value! : v)));
        } else {
          setDescriptions((prev) => prev.map((v, i) => (i === index ? data.value! : v)));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error regenerando alternativa.');
      } finally {
        setRegenKey(null);
      }
    }

    async function copyWithBadge(text: string, key: string) {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }

    function handleCopyAll() {
      const fullText = [
        'TEXTOS PRINCIPALES',
        ...primaryTexts.map((t, i) => `${i + 1}. ${t}`),
        '',
        'TÍTULOS',
        ...headlines.map((h, i) => `${i + 1}. ${h}`),
        '',
        'DESCRIPCIONES',
        ...descriptions.map((d, i) => `${i + 1}. ${d}`),
        '',
        `LLAMADA A LA ACCIÓN RECOMENDADA: ${recommendedCTA}`,
      ].join('\n');
      void copyWithBadge(fullText, 'all');
    }

    async function handleSaveCampaign() {
      if (primaryTexts.length !== 5) return;
      setIsSavingCampaign(true);
      setSaveNotice(null);
      setError(null);

      const now = new Date().toISOString();
      const id =
        activeCampaignId ||
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

      const record: MetaCampaignRecord = {
        id,
        createdAt: campaigns.find((c) => c.id === id)?.createdAt || now,
        updatedAt: now,
        codigo: summary.codigo,
        tipoInmueble: summary.tipoInmueble,
        operacion: summary.operacion,
        distrito: summary.distritoUbicacion,
        precio: summary.precioMoneda,
        url: '',
        tone,
        useEmojis,
        summary,
        rawDescription,
        primaryTexts,
        headlines,
        descriptions,
        recommendedCTA,
        repoPath: activeRepoPath,
        sha: activeSha,
      };

      try {
        const res = await fetch('/api/meta-campaigns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(record),
        });
        const data = (await res.json()) as {
          campaign?: MetaCampaignRecord;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo guardar la campaña.');
        }
        const saved = data.campaign || record;
        const updated = [saved, ...campaigns.filter((c) => c.id !== saved.id)];
        setCampaigns(updated);
        localStorage.setItem(LOCAL_CAMPAIGNS_KEY, JSON.stringify(updated));
        setActiveCampaignId(saved.id);
        setActiveRepoPath(saved.repoPath);
        setActiveSha(saved.sha);
        setSaveNotice('Campaña guardada en el historial');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error guardando campaña.');
      } finally {
        setIsSavingCampaign(false);
      }
    }

    function handleLoadCampaign(c: MetaCampaignRecord, asDuplicate = false) {
      setActiveCampaignId(asDuplicate ? null : c.id);
      setActiveRepoPath(asDuplicate ? undefined : c.repoPath);
      setActiveSha(asDuplicate ? undefined : c.sha);
      setSelectedHistoryId('');
      setRawDescription(c.rawDescription || '');
      setSummary({ ...EMPTY_SUMMARY, ...c.summary });
      setTone(c.tone || 'Profesional y persuasivo');
      setUseEmojis(Boolean(c.useEmojis));
      setPrimaryTexts(c.primaryTexts || []);
      setHeadlines(c.headlines || []);
      setDescriptions(c.descriptions || []);
      setRecommendedCTA(c.recommendedCTA || 'Enviar mensaje de WhatsApp');
      setShowHistory(false);
      setSaveNotice(asDuplicate ? 'Campaña duplicada lista para editar' : null);
      onStatusChange?.('ready');
    }

    async function handleDeleteCampaign(c: MetaCampaignRecord) {
      if (!confirm(`¿Eliminar esta campaña de ${c.distrito || c.codigo || 'Meta Ads'}?`)) return;
      try {
        if (c.repoPath) {
          await fetch('/api/meta-campaigns', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ repoPath: c.repoPath, sha: c.sha }),
          });
        }
        const updated = campaigns.filter((item) => item.id !== c.id);
        setCampaigns(updated);
        localStorage.setItem(LOCAL_CAMPAIGNS_KEY, JSON.stringify(updated));
        if (activeCampaignId === c.id) handleNewCampaign();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo eliminar la campaña.');
      }
    }

    function handleNewCampaign() {
      setActiveCampaignId(null);
      setActiveRepoPath(undefined);
      setActiveSha(undefined);
      setSelectedHistoryId('');
      setRawDescription('');
      setSummary(EMPTY_SUMMARY);
      setPrimaryTexts([]);
      setHeadlines([]);
      setDescriptions([]);
      setRecommendedCTA('');
      setSaveNotice(null);
      setError(null);
      onStatusChange?.('idle');
    }

    const filteredCampaigns = useMemo(() => {
      const q = historySearch.trim().toLowerCase();
      if (!q) return campaigns;
      return campaigns.filter(
        (c) =>
          (c.codigo || '').toLowerCase().includes(q) ||
          (c.distrito || '').toLowerCase().includes(q) ||
          (c.tipoInmueble || '').toLowerCase().includes(q) ||
          (c.operacion || '').toLowerCase().includes(q)
      );
    }, [campaigns, historySearch]);

    const hasResults =
      primaryTexts.length === 5 && headlines.length === 5 && descriptions.length === 5;

    return (
      <div className="space-y-5">
        {/* Sub-header META ADS */}
        <div className="rounded-2xl bg-[#0B1F3A] text-white px-5 py-4 border-b-4 border-[#DC1C2E] flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#DC1C2E] flex items-center justify-center">
              <Megaphone className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-wide">
                META ADS – GENERADOR INMOBILIARIO
              </h2>
              <p className="text-xs text-slate-300">
                15 alternativas publicitarias para Facebook e Instagram · Mercado Peruano
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              <History className="h-4 w-4" />
              <span>Historial Campañas ({campaigns.length})</span>
            </button>
            <button
              type="button"
              onClick={handleNewCampaign}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC1C2E] hover:bg-[#b91525] px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              <Plus className="h-4 w-4" />
              <span>Nueva campaña</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
            <div className="flex-1">{error}</div>
            <button type="button" onClick={() => setError(null)} className="text-red-500">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Historial de Campañas */}
        {showHistory && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#0B1F3A] uppercase tracking-wider">
                Historial de Campañas Guardadas
              </h3>
              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Buscar por código, distrito, tipo..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {filteredCampaigns.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No hay campañas guardadas todavía.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-left">Fecha</th>
                      <th className="px-3 py-2.5 text-left">Código</th>
                      <th className="px-3 py-2.5 text-left">Tipo / Operación</th>
                      <th className="px-3 py-2.5 text-left">Distrito</th>
                      <th className="px-3 py-2.5 text-left">Precio</th>
                      <th className="px-3 py-2.5 text-left">CTA</th>
                      <th className="px-3 py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredCampaigns.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">
                          {new Date(c.updatedAt).toLocaleDateString('es-PE')}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B1F3A]">
                          {c.codigo || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          {[c.tipoInmueble, c.operacion].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="px-3 py-2.5">{c.distrito || '—'}</td>
                        <td className="px-3 py-2.5">{c.precio || '—'}</td>
                        <td className="px-3 py-2.5 text-slate-600">{c.recommendedCTA}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleLoadCampaign(c, false)}
                            className="rounded-lg bg-[#0B1F3A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#132f57]"
                          >
                            Recuperar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadCampaign(c, true)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <CopyPlus className="h-3 w-3" />
                            <span>Duplicar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCampaign(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Inputs & Summary */}
          <section className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                  <Database className="h-3.5 w-3.5 text-[#DC1C2E]" />
                  <span>Cargar inmueble desde Historial de Registros</span>
                </label>
                <select
                  value={selectedHistoryId}
                  onChange={(e) => handleSelectHistoryRecord(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                >
                  <option value="">
                    {records.length > 0
                      ? 'Seleccionar un registro guardado...'
                      : 'No hay registros guardados todavía'}
                  </option>
                  {records.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {[
                        rec.adId || null,
                        rec.district || rec.metadata?.distrito || null,
                        rec.title,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Descripción comercial / Data del inmueble
                </label>
                <textarea
                  value={rawDescription}
                  onChange={(e) => setRawDescription(e.target.value)}
                  rows={5}
                  placeholder="Pega aquí la descripción del inmueble o usa la data ya cargada desde Anuncio Inmobiliario / Suite..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Editable Property Summary */}
              <div className="border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowSummaryFields((v) => !v)}
                  className="text-xs font-bold text-[#0B1F3A] hover:underline mb-2.5 flex items-center justify-between w-full"
                >
                  <span>Resumen editable del inmueble</span>
                  <span className="text-[11px] font-medium text-slate-500">
                    {showSummaryFields ? 'Ocultar' : 'Mostrar'}
                  </span>
                </button>

                {showSummaryFields && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                    {SUMMARY_FIELDS.map(({ key, label }) => (
                      <div key={key}>
                        <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
                          {label}
                        </label>
                        <input
                          type="text"
                          value={summary[key]}
                          onChange={(e) =>
                            setSummary((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tone & Emojis */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tono comercial
                  </label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                  >
                    {TONES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useEmojis}
                      onChange={(e) => setUseEmojis(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#DC1C2E] focus:ring-[#DC1C2E]"
                    />
                    <span className="text-xs font-semibold text-slate-700">
                      Activar emojis en los anuncios
                    </span>
                  </label>
                </div>
              </div>

              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerateCampaign()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#DC1C2E] px-4 py-3 text-sm font-bold text-white hover:bg-[#b91525] disabled:opacity-60 transition shadow-sm"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generando 15 alternativas...</span>
                  </>
                ) : (
                  <>
                    <Megaphone className="h-4 w-4" />
                    <span>Generar campaña</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Right Panel: 15 Alternatives */}
          <section className="lg:col-span-7 space-y-4">
            {!hasResults && !isGenerating && (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-[#0B1F3A] mb-4">
                  <Megaphone className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-800">
                  Genera tu campaña de Meta Ads (15 alternativas)
                </h3>
                <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
                  Selecciona un registro de tu historial o usa la data ya cargada para
                  obtener 5 textos principales, 5 títulos, 5 descripciones y la llamada a
                  la acción recomendada para Facebook e Instagram.
                </p>
              </div>
            )}

            {isGenerating && (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
                <Loader2 className="h-8 w-8 animate-spin text-[#DC1C2E] mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-700">
                  Generando 5 textos principales, 5 títulos y 5 descripciones...
                </p>
              </div>
            )}

            {hasResults && (
              <div className="space-y-5">
                {/* Global Campaign Toolbar */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyAll}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132f57]"
                    >
                      {copiedKey === 'all' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKey === 'all'
                          ? 'Campaña copiada'
                          : 'Copiar toda la campaña'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => void handleGenerateCampaign()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Regenerar campaña completa</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isSavingCampaign}
                    onClick={() => void handleSaveCampaign()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC1C2E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#b91525] disabled:opacity-60"
                  >
                    {isSavingCampaign ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Guardar campaña</span>
                  </button>
                </div>

                {saveNotice && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5" />
                    <span>{saveNotice}</span>
                  </div>
                )}

                {/* 1. TEXTOS PRINCIPALES (5) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-[#0B1F3A]">
                      TEXTOS PRINCIPALES (5)
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        void copyWithBadge(
                          primaryTexts.map((t, i) => `${i + 1}. ${t}`).join('\n\n'),
                          'sec-primary'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey === 'sec-primary' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>Copiar sección</span>
                    </button>
                  </div>

                  {primaryTexts.map((text, idx) => {
                    const key = `primaryTexts-${idx}`;
                    return (
                      <div key={key} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#0B1F3A]">
                            {APPROACH_LABELS[idx] || `Texto ${idx + 1}`}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500">
                              {text.length} car.
                            </span>
                            <button
                              type="button"
                              onClick={() => void copyWithBadge(text, key)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {copiedKey === key ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedKey === key ? 'Copiado' : 'Copiar'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={regenKey === key}
                              onClick={() => void handleRegenerateItem('primaryTexts', idx)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <RefreshCw
                                className={`h-3 w-3 ${regenKey === key ? 'animate-spin' : ''}`}
                              />
                              <span>Regenerar</span>
                            </button>
                          </div>
                        </div>
                        <textarea
                          rows={4}
                          value={text}
                          onChange={(e) =>
                            setPrimaryTexts((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-[#0B1F3A] focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* 2. TÍTULOS (5) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-[#0B1F3A]">
                      TÍTULOS (5)
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        void copyWithBadge(
                          headlines.map((t, i) => `${i + 1}. ${t}`).join('\n'),
                          'sec-headlines'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey === 'sec-headlines' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>Copiar sección</span>
                    </button>
                  </div>

                  {headlines.map((title, idx) => {
                    const key = `headlines-${idx}`;
                    return (
                      <div key={key} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-500 w-5">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          value={title}
                          onChange={(e) =>
                            setHeadlines((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          className="flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                        />
                        <span
                          className={`text-[11px] font-medium whitespace-nowrap ${
                            title.length <= 40 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {title.length}/40
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyWithBadge(title, key)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {copiedKey === key ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedKey === key ? 'Copiado' : 'Copiar'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={regenKey === key}
                          onClick={() => void handleRegenerateItem('headlines', idx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${regenKey === key ? 'animate-spin' : ''}`}
                          />
                          <span>Regenerar</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* 3. DESCRIPCIONES (5) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-[#0B1F3A]">
                      DESCRIPCIONES (5)
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        void copyWithBadge(
                          descriptions.map((t, i) => `${i + 1}. ${t}`).join('\n'),
                          'sec-desc'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey === 'sec-desc' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>Copiar sección</span>
                    </button>
                  </div>

                  {descriptions.map((desc, idx) => {
                    const key = `descriptions-${idx}`;
                    return (
                      <div key={key} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-500 w-5">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          value={desc}
                          onChange={(e) =>
                            setDescriptions((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          className="flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs sm:text-sm text-slate-800 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                        />
                        <span
                          className={`text-[11px] font-medium whitespace-nowrap ${
                            desc.length <= 30 ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {desc.length} car.
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyWithBadge(desc, key)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {copiedKey === key ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedKey === key ? 'Copiado' : 'Copiar'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={regenKey === key}
                          onClick={() => void handleRegenerateItem('descriptions', idx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${regenKey === key ? 'animate-spin' : ''}`}
                          />
                          <span>Regenerar</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* 4. CTA Recomendada */}
                <div className="rounded-2xl border border-[#0B1F3A]/20 bg-[#0B1F3A] text-white p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      Llamada a la acción recomendada
                    </span>
                    <span className="text-sm sm:text-base font-bold">
                      {recommendedCTA}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#DC1C2E] px-3 py-1 text-xs font-bold">
                    Meta Ads
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }
);

export default MetaAdsWindow;
