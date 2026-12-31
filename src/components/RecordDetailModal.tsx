import { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Megaphone,
  MessageCircle,
  Pencil,
  X,
} from 'lucide-react';
import type { PropertyRecord } from '../types';
import { calculateAntiguedad } from '../utils/antiguedad';

interface RecordDetailModalProps {
  record: PropertyRecord | null;
  onClose: () => void;
  onEdit: (record: PropertyRecord) => void;
  onLaunchMetaAds?: (record: PropertyRecord) => void;
}

type ViewTab = 'ficha' | 'anuncio' | 'whatsapp' | 'meta';

export default function RecordDetailModal({
  record,
  onClose,
  onEdit,
  onLaunchMetaAds,
}: RecordDetailModalProps) {
  const [activeTab, setActiveTab] = useState<ViewTab>('anuncio');
  const [copiedKeys, setCopiedKeys] = useState<string[]>([]);

  if (!record) return null;

  async function copyText(text: string, key: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  }

  const antiguedadLabel =
    calculateAntiguedad(record.anioConstruccion || record.antiguedad).label || '—';

  const infoItems: Array<{ label: string; value: string }> = [
    { label: 'ID', value: record.adId || '—' },
    { label: 'Operación', value: record.operacion || record.metadata?.operacion || '—' },
    { label: 'Tipo', value: record.tipoInmueble || record.metadata?.tipoInmueble || '—' },
    {
      label: 'Precio',
      value: record.precio
        ? `${record.moneda === 'PEN' ? 'S/' : 'USD'} ${record.precio}`
        : '—',
    },
    { label: 'Distrito', value: record.district || record.metadata?.distrito || '—' },
    { label: 'Dirección', value: record.exactAddress || '—' },
    { label: 'Propietario', value: record.ownerName || '—' },
    {
      label: 'Metrajes',
      value:
        [
          record.areaTotal ? `Total: ${record.areaTotal} m²` : record.metadata?.areaTotal,
          record.areaTechada ? `Techada: ${record.areaTechada} m²` : null,
          record.areaLibre ? `Libre: ${record.areaLibre} m²` : null,
        ]
          .filter(Boolean)
          .join(' · ') || '—',
    },
    { label: 'Antigüedad', value: antiguedadLabel },
    {
      label: 'Habitaciones',
      value: record.habitaciones || record.metadata?.habitaciones || '—',
    },
    { label: 'Baños', value: record.banos || record.metadata?.banos || '—' },
    { label: 'Cocheras', value: record.cocheras || record.metadata?.cocheras || '—' },
    { label: 'Depósitos', value: record.depositos || record.metadata?.depositos || '—' },
    { label: 'Piso', value: record.piso || '—' },
    { label: 'Ascensores', value: record.ascensores || '—' },
    { label: 'Cuarto y baño servicio', value: record.cuartoBanoServicio || '—' },
    { label: 'Mascotas', value: record.mascotas || '—' },
    {
      label: 'Áreas comunes',
      value:
        record.tieneAreasComunes === 'Sí' && record.areasComunesDetalle
          ? `Sí (${record.areasComunesDetalle})`
          : record.tieneAreasComunes || '—',
    },
    {
      label: 'Amoblado',
      value:
        record.estadoAmoblado && record.amobladoDetalle
          ? `${record.estadoAmoblado} (${record.amobladoDetalle})`
          : record.estadoAmoblado || '—',
    },
  ];

  const isSuiteLinked = Boolean(record.suiteLinked || record.suitePropertyId);
  const hasMeta = Boolean(record.metaAds && record.metaAds.primaryTexts?.length === 5);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0B1F3A] text-white flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {record.adId && (
                <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-mono font-bold">
                  {record.adId}
                </span>
              )}
              {isSuiteLinked ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  <Building2 className="h-3 w-3" />
                  <span>Vinculado con Suite</span>
                </span>
              ) : (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-slate-300">
                  Sin vincular con Suite
                </span>
              )}
              {hasMeta && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DC1C2E]/80 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <Megaphone className="h-3 w-3" />
                  <span>Con campaña Meta</span>
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-bold leading-snug select-text">
              {record.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(record);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-tabs inside Read-Only View */}
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('anuncio')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'anuncio'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Anuncio Comercial</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('whatsapp')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'whatsapp'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Mensaje WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('meta')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'meta'
                ? 'bg-[#DC1C2E] text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" />
            <span>Campaña Meta Ads</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ficha')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'ficha'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Ficha Técnica</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 select-text">
          {activeTab === 'ficha' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {infoItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                >
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {item.label}
                  </span>
                  <span className="block text-xs font-semibold text-slate-900 mt-0.5 break-words">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'anuncio' && (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Anuncio Inmobiliario Guardado
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(record.title, 'title')}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      copiedKeys.includes('title')
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {copiedKeys.includes('title') ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedKeys.includes('title') ? 'Título copiado' : 'Copiar título'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void copyText(record.plainText, 'ad')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F3A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#132f57]"
                  >
                    {copiedKeys.includes('ad') ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedKeys.includes('ad') ? 'Copiado' : 'Copiar anuncio'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void import('../utils/exportDocx').then((m) =>
                        m.exportAdToDocx(record.title, record.sections)
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3 w-3 text-blue-600" />
                    <span>Word</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void import('../utils/exportPdf').then((m) =>
                        m.exportAdToPdf(record.title, record.sections)
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3 w-3 text-red-600" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4 text-slate-800">
                <h4 className="text-sm sm:text-base font-extrabold text-[#0B1F3A]">
                  {record.title}
                </h4>
                {record.sections.map((section, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <h5 className="text-xs font-bold text-slate-900">
                      {section.heading}
                    </h5>
                    {section.type === 'bullets' ? (
                      <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-slate-700">
                        {section.content.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <div className="space-y-2">
                        {section.content.map((para, i) => (
                          <p
                            key={i}
                            className="text-xs sm:text-sm leading-relaxed text-slate-700 text-justify"
                          >
                            {para}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'whatsapp' && (
            record.whatsappMessage ? (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 bg-emerald-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Mensaje de WhatsApp Guardado</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText(record.whatsappMessage!, 'wa')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      {copiedKeys.includes('wa') ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedKeys.includes('wa') ? 'Copiado' : 'Copiar WhatsApp'}</span>
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(record.whatsappMessage)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3 w-3 text-emerald-600" />
                      <span>Abrir</span>
                    </a>
                  </div>
                </div>
                <div className="p-4 bg-[#EFEAE2]">
                  <div className="rounded-xl bg-white p-4 shadow-xs border border-black/5">
                    <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-slate-800 break-words">
                      {record.whatsappMessage}
                    </pre>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                Este registro aún no tiene un mensaje de WhatsApp guardado.
              </div>
            )
          )}

          {activeTab === 'meta' && (
            hasMeta && record.metaAds ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                  <span className="text-xs font-bold text-[#0B1F3A]">
                    Campaña Meta Ads Guardada · CTA: {record.metaAds.recommendedCTA}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const m = record.metaAds!;
                      const txt = [
                        'TEXTOS PRINCIPALES',
                        ...m.primaryTexts.map((t, i) => `${i + 1}. ${t}`),
                        '',
                        'TÍTULOS',
                        ...m.headlines.map((h, i) => `${i + 1}. ${h}`),
                        '',
                        'DESCRIPCIONES',
                        ...m.descriptions.map((d, i) => `${i + 1}. ${d}`),
                        '',
                        `CTA: ${m.recommendedCTA}`,
                      ].join('\n');
                      void copyText(txt, 'meta-all');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#DC1C2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#b91525]"
                  >
                    {copiedKeys.includes('meta-all') ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedKeys.includes('meta-all') ? 'Campaña copiada' : 'Copiar toda la campaña'}
                    </span>
                  </button>
                </div>

                {/* Textos Principales */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <h4 className="text-xs font-bold text-[#0B1F3A]">TEXTOS PRINCIPALES (5)</h4>
                  {record.metaAds.primaryTexts.map((t, i) => {
                    const k = `meta-p-${i}`;
                    return (
                      <div key={k} className="rounded-lg bg-slate-50 p-3 flex items-start justify-between gap-3">
                        <p className="text-xs text-slate-800 whitespace-pre-wrap flex-1">
                          <strong>{i + 1}.</strong> {t}
                        </p>
                        <button
                          type="button"
                          onClick={() => void copyText(t, k)}
                          className={`shrink-0 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            copiedKeys.includes(k)
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {copiedKeys.includes(k) ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedKeys.includes(k) ? 'Copiado' : 'Copiar'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Títulos */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <h4 className="text-xs font-bold text-[#0B1F3A]">TÍTULOS (5)</h4>
                    {record.metaAds.headlines.map((h, i) => {
                      const k = `meta-h-${i}`;
                      return (
                        <div key={k} className="rounded-lg bg-slate-50 px-3 py-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-800">
                            <strong>{i + 1}.</strong> {h}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(h, k)}
                            className={`shrink-0 inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                              copiedKeys.includes(k)
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {copiedKeys.includes(k) ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedKeys.includes(k) ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Descripciones */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <h4 className="text-xs font-bold text-[#0B1F3A]">DESCRIPCIONES (5)</h4>
                    {record.metaAds.descriptions.map((d, i) => {
                      const k = `meta-d-${i}`;
                      return (
                        <div key={k} className="rounded-lg bg-slate-50 px-3 py-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-800">
                            <strong>{i + 1}.</strong> {d}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(d, k)}
                            className={`shrink-0 inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                              copiedKeys.includes(k)
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {copiedKeys.includes(k) ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedKeys.includes(k) ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  Este registro aún no tiene una campaña de Meta Ads guardada.
                </p>
                {onLaunchMetaAds && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLaunchMetaAds(record);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC1C2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b91525]"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>Generar campaña Meta Ads ahora</span>
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
