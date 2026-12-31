import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  MessageCircle,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import type { AttachmentFile } from '../types';
import { processUploadedFile } from '../utils/fileReader';

export interface WhatsappWindowHandle {
  triggerInitial: (override?: {
    rawInput?: string;
    attachments?: AttachmentFile[];
  }) => Promise<void>;
  resetOutput: () => void;
  applyCrmData: (data: {
    priceInfo?: string;
    listingUrl?: string;
    videoUrl?: string;
    existingMessage?: string;
  }) => void;
  getExportData: () => {
    whatsappMessage: string | null;
    listingUrl: string;
    videoUrl: string;
  };
}

interface WhatsappWindowProps {
  rawInput: string;
  enrichedRawInput?: string;
  generatedAdTitle?: string;
  generatedAdDescription?: string;
  onRawInputChange: (val: string) => void;
  attachments: AttachmentFile[];
  onAttachmentsChange: (updater: (prev: AttachmentFile[]) => AttachmentFile[]) => void;
  onStatusChange?: (status: 'idle' | 'loading' | 'needs_confirmation' | 'ready') => void;
  onMessageGenerated?: (message: string) => void;
}

interface WhatsappApiResponse {
  status: 'needs_confirmation' | 'ready';
  questionToOscar?: string;
  message?: string;
  error?: string;
}

const WhatsappWindow = forwardRef<WhatsappWindowHandle, WhatsappWindowProps>(
  function WhatsappWindow(
    {
      rawInput,
      enrichedRawInput,
      generatedAdTitle = '',
      generatedAdDescription = '',
      onRawInputChange,
      attachments,
      onAttachmentsChange,
      onStatusChange,
      onMessageGenerated,
    },
    ref
  ) {
    const [adTitle, setAdTitle] = useState(generatedAdTitle);
    const [adDescription, setAdDescription] = useState(generatedAdDescription);
    const [priceInfo, setPriceInfo] = useState('');
    const [listingUrl, setListingUrl] = useState('');
    const [videoUrl, setVideoUrl] = useState('');
    const [scheduleInfo, setScheduleInfo] = useState('');
    const [includeSigi, setIncludeSigi] = useState(false);

    useEffect(() => {
      setAdTitle(generatedAdTitle || '');
    }, [generatedAdTitle]);

    useEffect(() => {
      setAdDescription(generatedAdDescription || '');
    }, [generatedAdDescription]);

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [questionToOscar, setQuestionToOscar] = useState<string | null>(null);
    const [oscarReply, setOscarReply] = useState('');
    const [finalMessage, setFinalMessage] = useState<string | null>(null);
    const [refineInput, setRefineInput] = useState('');
    const [copied, setCopied] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useImperativeHandle(ref, () => ({
      triggerInitial: async (override) => {
        await callWhatsappApi('initial', undefined, override);
      },
      resetOutput: () => {
        setQuestionToOscar(null);
        setOscarReply('');
        setFinalMessage(null);
        setRefineInput('');
        setError(null);
        onStatusChange?.('idle');
      },
      applyCrmData: (data) => {
        if (data.priceInfo !== undefined) setPriceInfo(data.priceInfo);
        if (data.listingUrl !== undefined) setListingUrl(data.listingUrl);
        if (data.videoUrl !== undefined) setVideoUrl(data.videoUrl);
        if (data.existingMessage) {
          setFinalMessage(data.existingMessage);
          setQuestionToOscar(null);
          onStatusChange?.('ready');
        }
      },
      getExportData: () => ({
        whatsappMessage: finalMessage,
        listingUrl: listingUrl.trim(),
        videoUrl: videoUrl.trim(),
      }),
    }));

    async function handleFileSelect(files: FileList | null) {
      if (!files || files.length === 0) return;
      setError(null);
      try {
        const processed = await Promise.all(Array.from(files).map(processUploadedFile));
        onAttachmentsChange((prev) => [...prev, ...processed]);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'No se pudo procesar el archivo adjunto.'
        );
      }
    }

    function removeAttachment(id: string) {
      onAttachmentsChange((prev) => prev.filter((a) => a.id !== id));
    }

    async function callWhatsappApi(
      confirmStage: 'initial' | 'confirmed' | 'refine',
      replyText?: string,
      override?: { rawInput?: string; attachments?: AttachmentFile[] }
    ) {
      setIsLoading(true);
      setError(null);
      onStatusChange?.('loading');

      const combinedAdContent = [
        adTitle.trim() ? `Título del anuncio: ${adTitle.trim()}` : '',
        adDescription.trim() || enrichedRawInput || rawInput,
      ]
        .filter(Boolean)
        .join('\n\n');
      const effectiveRawInput = override?.rawInput ?? combinedAdContent;
      const effectiveAttachments = override?.attachments ?? attachments;

      try {
        const res = await fetch('/api/whatsapp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            confirmStage,
            rawInput: effectiveRawInput,
            listingUrl: listingUrl.trim() || undefined,
            videoUrl: videoUrl.trim() || undefined,
            priceInfo: priceInfo.trim() || undefined,
            scheduleInfo: scheduleInfo.trim() || undefined,
            includeSigi,
            oscarReply: replyText,
            previousMessage: finalMessage || undefined,
            attachments: effectiveAttachments.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              base64Data: a.base64Data,
              extractedText: a.extractedText,
            })),
          }),
        });

        const data = (await res.json()) as WhatsappApiResponse;
        if (!res.ok) {
          throw new Error(data.error || 'Error al generar el mensaje de WhatsApp.');
        }

        if (data.status === 'needs_confirmation') {
          setQuestionToOscar(
            data.questionToOscar ||
              '¿Deseas agregar, corregir o destacar algún detalle antes de redactar el mensaje final?'
          );
          setFinalMessage(null);
          onStatusChange?.('needs_confirmation');
        } else if (data.status === 'ready' && data.message) {
          setFinalMessage(data.message);
          setQuestionToOscar(null);
          setOscarReply('');
          setRefineInput('');
          onStatusChange?.('ready');
          onMessageGenerated?.(data.message);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error inesperado.');
        onStatusChange?.('idle');
      } finally {
        setIsLoading(false);
      }
    }

    function handleReset() {
      setAdTitle('');
      setAdDescription('');
      onRawInputChange('');
      onAttachmentsChange(() => []);
      setPriceInfo('');
      setListingUrl('');
      setVideoUrl('');
      setScheduleInfo('');
      setIncludeSigi(false);
      setQuestionToOscar(null);
      setOscarReply('');
      setFinalMessage(null);
      setRefineInput('');
      setError(null);
      onStatusChange?.('idle');
    }

    async function handleCopy() {
      if (!finalMessage) return;
      await navigator.clipboard.writeText(finalMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }

    return (
      <div className="space-y-4">
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
            <div className="flex-1">{error}</div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-red-500 hover:text-red-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Shared Property Input + WhatsApp specifics */}
          <section className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    Datos para WhatsApp
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Limpiar</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Título del inmueble (desde el anuncio generado)
                </label>
                <input
                  type="text"
                  value={adTitle}
                  onChange={(e) => setAdTitle(e.target.value)}
                  placeholder="Se completa automáticamente al generar o cargar el anuncio..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/10 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Descripción del inmueble (desde el anuncio generado)
                </label>
                <textarea
                  value={adDescription || rawInput}
                  onChange={(e) => {
                    setAdDescription(e.target.value);
                    onRawInputChange(e.target.value);
                  }}
                  rows={7}
                  placeholder="Se completa automáticamente con la descripción del anuncio generado..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/10 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Precio y moneda
                  </label>
                  <input
                    type="text"
                    value={priceInfo}
                    onChange={(e) => setPriceInfo(e.target.value)}
                    placeholder="Ej: S/ 3,600 / mes o USD 245,000"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Horarios de visita (opcional)
                  </label>
                  <input
                    type="text"
                    value={scheduleInfo}
                    onChange={(e) => setScheduleInfo(e.target.value)}
                    placeholder="Ej: Lunes a viernes 10am a 5pm"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1">
                  <Link2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>Enlace del anuncio (opcional)</span>
                </label>
                <input
                  type="url"
                  value={listingUrl}
                  onChange={(e) => setListingUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1">
                  <Video className="h-3.5 w-3.5 text-slate-400" />
                  <span>Enlace del video (opcional)</span>
                </label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSigi}
                  onChange={(e) => setIncludeSigi(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span className="text-xs font-medium text-slate-700">
                  Incluir ID Sigi (si consta en la ficha)
                </span>
              </label>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.md,.csv,image/*"
                  onChange={(e) => void handleFileSelect(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-100/70 transition"
                >
                  <Paperclip className="h-4 w-4 text-slate-400" />
                  <span>Adjuntar ficha, captura, PDF o Word</span>
                </button>

                {attachments.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {attachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <FileText className="h-3.5 w-3.5 text-slate-500" />
                        <span className="max-w-[150px] truncate">{att.name}</span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(att.id)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => void callWhatsappApi('initial')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition shadow-sm"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Revisando datos...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generar Respuesta Rápida</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Right Panel: Confirmation or WhatsApp Ready Message */}
          <section className="lg:col-span-7 space-y-4">
            {!questionToOscar && !finalMessage && !isLoading && (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-4">
                  <MessageCircle className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-800">
                  Mensajes de WhatsApp · Oscar Russo (Remax Power Expo)
                </h3>
                <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
                  Los datos y archivos que subas en cualquiera de las dos ventanas se
                  comparten automáticamente. Primero confirmaremos si deseas agregar o
                  corregir algún detalle y luego tendrás el mensaje listo para copiar.
                </p>
              </div>
            )}

            {isLoading && !questionToOscar && !finalMessage && (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-700">
                  Analizando los datos del inmueble para WhatsApp...
                </p>
              </div>
            )}

            {questionToOscar && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm space-y-4">
                <div className="flex items-start gap-3">
                  <MessageCircle className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-emerald-950">
                      Confirmación previa antes de redactar
                    </h3>
                    <p className="mt-1.5 text-sm text-emerald-900 whitespace-pre-line">
                      {questionToOscar}
                    </p>
                  </div>
                </div>

                <textarea
                  value={oscarReply}
                  onChange={(e) => setOscarReply(e.target.value)}
                  rows={3}
                  placeholder="Agrega aquí datos, correcciones o detalles a destacar (o déjalo vacío si está todo listo)..."
                  className="w-full rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void callWhatsappApi('confirmed', oscarReply)}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>
                      {oscarReply.trim()
                        ? 'Confirmar y Redactar Mensaje'
                        : 'Continuar y Redactar Mensaje'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {finalMessage && (
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Mensaje listo para WhatsApp
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copiar mensaje</span>
                        </>
                      )}
                    </button>

                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(finalMessage)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Abrir WhatsApp</span>
                    </a>
                  </div>
                </div>

                {/* WhatsApp chat-style preview preserving asterisks & URLs */}
                <div className="p-5 sm:p-6 bg-[#EFEAE2]">
                  <div className="max-w-xl rounded-2xl rounded-tl-sm bg-white p-4 sm:p-5 shadow-sm border border-black/5">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 break-words">
                      {finalMessage}
                    </pre>
                  </div>
                </div>

                {/* Quick refinement bar */}
                <div className="border-t border-slate-200 p-4 bg-slate-50/50 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={refineInput}
                    onChange={(e) => setRefineInput(e.target.value)}
                    placeholder="¿Necesitas un ajuste puntual? Ej: cambia el precio a S/ 3,500 o agrega que acepta mascota pequeña..."
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isLoading || !refineInput.trim()}
                    onClick={() => void callWhatsappApi('refine', refineInput)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132f57] disabled:opacity-50 transition"
                  >
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Ajustar</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }
);

export default WhatsappWindow;
