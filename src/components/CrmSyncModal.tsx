import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { CrmProperty } from '../types';

interface CrmSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProperty: (prop: CrmProperty) => void;
}

export default function CrmSyncModal({
  isOpen,
  onClose,
  onSelectProperty,
}: CrmSyncModalProps) {
  const [properties, setProperties] = useState<CrmProperty[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'alta' | 'prospecto' | 'baja'>('all');

  useEffect(() => {
    if (isOpen) {
      void fetchProperties();
    }
  }, [isOpen]);

  async function fetchProperties() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/crm');
      const data = (await res.json()) as {
        properties?: CrmProperty[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo conectar con Suite / CRM Cartera.');
      }
      setProperties(data.properties || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al consultar CRM Cartera.'
      );
    } finally {
      setLoading(false);
    }
  }

  const statusCounts = useMemo(() => {
    const counts = { all: properties.length, alta: 0, prospecto: 0, baja: 0 };
    for (const p of properties) {
      const st = String(p.status || 'alta').toLowerCase().trim();
      if (st === 'prospecto' || st === 'prospectos') counts.prospecto += 1;
      else if (st === 'baja') counts.baja += 1;
      else counts.alta += 1;
    }
    return counts;
  }, [properties]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return properties
      .filter((p) => {
        const st = String(p.status || 'alta').toLowerCase().trim();
        const normSt = st === 'prospectos' ? 'prospecto' : st === 'baja' ? 'baja' : 'alta';
        if (statusFilter !== 'all' && normSt !== statusFilter) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.systemId.toLowerCase().includes(q) ||
          p.district.toLowerCase().includes(q) ||
          p.ownerName.toLowerCase().includes(q) ||
          p.propertyType.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        String(b.systemId || b.title).localeCompare(String(a.systemId || a.title), undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );
  }, [properties, query, statusFilter]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#0B1F3A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-emerald-400" />
            <div>
              <h3 className="text-sm sm:text-base font-bold">
                Suite Inmobiliaria · CRM Cartera
              </h3>
              <p className="text-[11px] text-slate-300">
                Selecciona una propiedad para importar sus datos (sincronización recíproca)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void fetchProperties()}
              disabled={loading}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
              title="Actualizar lista"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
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

        <div className="p-4 border-b border-slate-100 bg-slate-50 space-y-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por ID Sigi, título, distrito, propietario o tipo..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Todos (${statusCounts.all})` },
                { id: 'alta', label: `Alta (${statusCounts.alta})` },
                { id: 'prospecto', label: `Prospectos (${statusCounts.prospecto})` },
                { id: 'baja', label: `Baja (${statusCounts.baja})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-[#0B1F3A] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-[#0B1F3A]" />
              <span className="text-xs font-medium">
                Conectando con CRM Cartera...
              </span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
              {error}
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-10">
              No se encontraron propiedades que coincidan con la búsqueda.
            </p>
          ) : (
            filtered.map((prop) => (
              <button
                key={prop.id}
                type="button"
                onClick={() => {
                  onSelectProperty(prop);
                  onClose();
                }}
                className="w-full text-left rounded-xl border border-slate-200 hover:border-[#0B1F3A] bg-white hover:bg-slate-50/80 p-3.5 transition flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {prop.systemId && (
                      <span className="rounded bg-[#0B1F3A] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {prop.systemId}
                      </span>
                    )}
                    {(() => {
                      const st = String(prop.status || 'alta').toLowerCase().trim();
                      if (st === 'prospecto' || st === 'prospectos') {
                        return (
                          <span className="rounded bg-amber-100 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                            Prospecto
                          </span>
                        );
                      }
                      if (st === 'baja') {
                        return (
                          <span className="rounded bg-rose-100 border border-rose-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                            Baja
                          </span>
                        );
                      }
                      return (
                        <span className="rounded bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                          Alta
                        </span>
                      );
                    })()}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                      {prop.operationType}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {prop.propertyType}
                    </span>
                    {prop.adPlainText && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Anuncio guardado</span>
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {prop.title || `${prop.propertyType} en ${prop.district}`}
                  </p>
                  <p className="text-xs text-slate-500">
                    {[
                      prop.ownerName || null,
                      prop.district,
                      prop.sqft ? `${prop.sqft} m²` : null,
                      prop.beds ? `${prop.beds} dorm.` : null,
                      prop.baths ? `${prop.baths} baños` : null,
                      prop.price
                        ? `${prop.currency === 'PEN' ? 'S/' : 'USD'} ${prop.price.toLocaleString()}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>

                <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                  Importar
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
