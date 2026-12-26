import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Database,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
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

export interface MetaAdsData {
  tone: string;
  useEmojis: boolean;
  primaryTexts: string[];
  headlines: string[];
  descriptions: string[];
  recommendedCTA: string;
  updatedAt: string;
}

export interface MetaAdsWindowHandle {
  loadFromAppProperty: (data: {
    recordId?: string | null;
    summary: Partial<MetaPropertySummary>;
    rawDescription: string;
    existingMetaAds?: MetaAdsData;
  }) => void;
  triggerGenerate: (override?: {
    recordId?: string | null;
    summary?: Partial<MetaPropertySummary>;
    rawDescription?: string;
  }) => Promise<MetaAdsData | undefined>;
  getMetaAdsData: () => MetaAdsData | undefined;
}

interface MetaAdsWindowProps {
  records: PropertyRecord[];
  onSaveToRecord: (recordId: string | null, metaAds: MetaAdsData) => Promise<void>;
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

const MetaAdsWindow = forwardRef<MetaAdsWindowHandle, MetaAdsWindowProps>(
  function MetaAdsWindow({ records, onSaveToRecord, onStatusChange }, ref) {
    const [selectedHistoryId, setSelectedHistoryId] = useState('');
    const [rawDescription, setRawDescription] = useState('');
    const [summary, setSummary] = useState<MetaPropertySummary>(EMPTY_SUMMARY);
    const [tone, setTone] = useState('Profesional y persuasivo');
    const [useEmojis, setUseEmojis] = useState(false);

    const [isGenerating, setIsGenerating] = useState(false);
    const [regenKey, setRegenKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copiedKeys, setCopiedKeys] = useState<string[]>([]);

    const [primaryTexts, setPrimaryTexts] = useState<string[]>([]);
    const [headlines, setHeadlines] = useState<string[]>([]);
    const [descriptions, setDescriptions] = useState<string[]>([]);
    const [recommendedCTA, setRecommendedCTA] = useState<string>('');

    const [isSavingCampaign, setIsSavingCampaign] = useState(false);
    const [saveNotice, setSaveNotice] = useState<string | null>(null);
    const [showSummaryFields, setShowSummaryFields] = useState(false);

    useImperativeHandle(ref, () => ({
      loadFromAppProperty: (data) => {
        if (data.recordId) setSelectedHistoryId(data.recordId);
        setSummary((prev) => ({
          ...EMPTY_SUMMARY,
          ...prev,
          ...Object.fromEntries(
            Object.entries(data.summary).filter(([, v]) => Boolean(v))
          ),
        }));
        if (data.rawDescription) setRawDescription(data.rawDescription);
        if (data.existingMetaAds) {
          setTone(data.existingMetaAds.tone || 'Profesional y persuasivo');
          setUseEmojis(Boolean(data.existingMetaAds.useEmojis));
          setPrimaryTexts(data.existingMetaAds.primaryTexts || []);
          setHeadlines(data.existingMetaAds.headlines || []);
          setDescriptions(data.existingMetaAds.descriptions || []);
          setRecommendedCTA(data.existingMetaAds.recommendedCTA || '');
          onStatusChange?.('ready');
        }
        setError(null);
      },
      triggerGenerate: async (override) => {
        const mergedSummary = override?.summary
          ? {
              ...EMPTY_SUMMARY,
              ...summary,
              ...Object.fromEntries(
                Object.entries(override.summary).filter(([, v]) => Boolean(v))
              ),
            }
          : summary;
        const nextRaw = override?.rawDescription ?? rawDescription;
        if (override?.recordId) setSelectedHistoryId(override.recordId);
        if (override?.summary) setSummary(mergedSummary);
        if (override?.rawDescription !== undefined) setRawDescription(nextRaw);
        return await handleGenerateCampaign({
          summary: mergedSummary,
          rawDescription: nextRaw,
          recordId: override?.recordId ?? (selectedHistoryId || null),
        });
      },
      getMetaAdsData: () => {
        if (primaryTexts.length !== 5) return undefined;
        return {
          tone,
          useEmojis,
          primaryTexts,
          headlines,
          descriptions,
          recommendedCTA,
          updatedAt: new Date().toISOString(),
        };
      },
    }));

    function handleSelectHistoryRecord(recordId: string) {
      setSelectedHistoryId(recordId);
      setSaveNotice(null);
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

      if (rec.metaAds) {
        setTone(rec.metaAds.tone || 'Profesional y persuasivo');
        setUseEmojis(Boolean(rec.metaAds.useEmojis));
        setPrimaryTexts(rec.metaAds.primaryTexts || []);
        setHeadlines(rec.metaAds.headlines || []);
        setDescriptions(rec.metaAds.descriptions || []);
        setRecommendedCTA(rec.metaAds.recommendedCTA || '');
        onStatusChange?.('ready');
      } else {
        setPrimaryTexts([]);
        setHeadlines([]);
        setDescriptions([]);
        setRecommendedCTA('');
        onStatusChange?.('idle');
      }
      setError(null);
    }

    async function handleGenerateCampaign(override?: {
      summary?: MetaPropertySummary;
      rawDescription?: string;
      recordId?: string | null;
    }): Promise<MetaAdsData | undefined> {
      const targetSummary = override?.summary ?? summary;
      const targetRaw = override?.rawDescription ?? rawDescription;
      const targetRecId = override?.recordId !== undefined ? override.recordId : selectedHistoryId;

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
            summary: targetSummary,
            rawDescription: targetRaw,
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
        const nextPrimary = data.primaryTexts || [];
        const nextHeadlines = data.headlines || [];
        const nextDescriptions = data.descriptions || [];
        const nextCta = data.recommendedCTA || 'Enviar mensaje de WhatsApp';

        setPrimaryTexts(nextPrimary);
        setHeadlines(nextHeadlines);
        setDescriptions(nextDescriptions);
        setRecommendedCTA(nextCta);
        setCopiedKeys([]);
        onStatusChange?.('ready');

        const metaObj: MetaAdsData = {
          tone,
          useEmojis,
          primaryTexts: nextPrimary,
          headlines: nextHeadlines,
          descriptions: nextDescriptions,
          recommendedCTA: nextCta,
          updatedAt: new Date().toISOString(),
        };

        if (targetRecId && nextPrimary.length === 5) {
          void onSaveToRecord(targetRecId, metaObj)
            .then(() => setSaveNotice('Campaña guardada automáticamente en el registro'))
            .catch(() => {});
        }
        return metaObj;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error generando campaña.');
        onStatusChange?.('idle');
        return undefined;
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
        setCopiedKeys((prev) => prev.filter((k) => k !== key));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error regenerando alternativa.');
      } finally {
        setRegenKey(null);
      }
    }

    async function copyWithBadge(text: string, key: string) {
      await navigator.clipboard.writeText(text);
      setCopiedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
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

    useEffect(() => {
      if (primaryTexts.length !== 5) return;
      const timer = setTimeout(() => {
        void handleSaveToRecord();
      }, 1000);
      return () => clearTimeout(timer);
    }, [primaryTexts, headlines, descriptions, recommendedCTA, tone, useEmojis]);

    async function handleSaveToRecord() {
      if (primaryTexts.length !== 5) return;
      setIsSavingCampaign(true);
      setSaveNotice(null);
      setError(null);
      try {
        await onSaveToRecord(selectedHistoryId || null, {
          tone,
          useEmojis,
          primaryTexts,
          headlines,
          descriptions,
          recommendedCTA,
          updatedAt: new Date().toISOString(),
        });
        setSaveNotice('Campaña guardada dentro del registro en el Historial');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al guardar en el registro.');
      } finally {
        setIsSavingCampaign(false);
      }
    }

    function handleNewCampaign() {
      setSelectedHistoryId('');
      setRawDescription('');
      setSummary(EMPTY_SUMMARY);
      setPrimaryTexts([]);
      setHeadlines([]);
      setDescriptions([]);
      setRecommendedCTA('');
      setSaveNotice(null);
      setError(null);
      setCopiedKeys([]);
      onStatusChange?.('idle');
    }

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
                15 alternativas publicitarias listas para copiar desde tus registros guardados
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewCampaign}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC1C2E] hover:bg-[#b91525] px-3.5 py-2 text-xs font-semibold text-white transition"
          >
            <Plus className="h-4 w-4" />
            <span>Limpiar / Nueva campaña</span>
          </button>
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Record Selector & Summary */}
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
                  placeholder="Selecciona un registro guardado o usa la data del inmueble activo..."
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
                      {copiedKeys.includes('all') ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKeys.includes('all')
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

                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
                    {isSavingCampaign ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>{isSavingCampaign ? 'Guardando...' : 'Guardado automático'}</span>
                  </span>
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
                      {copiedKeys.includes('sec-primary') ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKeys.includes('sec-primary') ? 'Sección copiada' : 'Copiar sección'}
                      </span>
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
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                copiedKeys.includes(key)
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {copiedKeys.includes(key) ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedKeys.includes(key) ? 'Copiado' : 'Copiar'}</span>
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
                      {copiedKeys.includes('sec-headlines') ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKeys.includes('sec-headlines') ? 'Sección copiada' : 'Copiar sección'}
                      </span>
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
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                            copiedKeys.includes(key)
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {copiedKeys.includes(key) ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedKeys.includes(key) ? 'Copiado' : 'Copiar'}</span>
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
                      {copiedKeys.includes('sec-desc') ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKeys.includes('sec-desc') ? 'Sección copiada' : 'Copiar sección'}
                      </span>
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
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                            copiedKeys.includes(key)
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {copiedKeys.includes(key) ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedKeys.includes(key) ? 'Copiado' : 'Copiar'}</span>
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
