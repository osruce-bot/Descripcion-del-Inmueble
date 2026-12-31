import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  FileText,
  HardHat,
  History,
  Loader2,
  MapPin,
  Paperclip,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  AlertCircle,
  ExternalLink,
  MessageCircle,
  Pencil,
  LogOut,
  Megaphone,
  Sun,
  Moon,
} from 'lucide-react';
import LoginScreen from './components/LoginScreen';
import RecordDetailModal from './components/RecordDetailModal';
import WhatsappWindow, { type WhatsappWindowHandle } from './components/WhatsappWindow';
import MetaAdsWindow, { type MetaAdsData, type MetaAdsWindowHandle } from './components/MetaAdsWindow';
import DistrictAutocomplete from './components/DistrictAutocomplete';
import { normalizeForSearch, toTitleCase } from './data/limaDistricts';
import { calculateAntiguedad } from './utils/antiguedad';
import type {
  AttachmentFile,
  CrmProperty,
  GeneratedAdResponse,
  NearbyPlace,
  PropertyRecord,
  StorageInfo,
} from './types';
import { processUploadedFile } from './utils/fileReader';

const LOCAL_STORAGE_KEY = 'descripcion_inmueble_records_v1';

export default function App() {
  // Input state
  const [rawInput, setRawInput] = useState('');
  const [adId, setAdId] = useState('');
  const [exactAddress, setExactAddress] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [district, setDistrict] = useState('');
  const [operacion, setOperacion] = useState('');
  const [tipoInmueble, setTipoInmueble] = useState('');
  const [moneda, setMoneda] = useState<'USD' | 'PEN'>('USD');
  const [precio, setPrecio] = useState('');
  const [areaTotal, setAreaTotal] = useState('');
  const [areaTechada, setAreaTechada] = useState('');
  const [areaLibre, setAreaLibre] = useState('');
  const [antiguedad, setAntiguedad] = useState('');
  const [habitaciones, setHabitaciones] = useState('');
  const [banos, setBanos] = useState('');
  const [cocheras, setCocheras] = useState('');
  const [depositos, setDepositos] = useState('');
  const [piso, setPiso] = useState('');
  const [ascensores, setAscensores] = useState('');
  const [tieneAreasComunes, setTieneAreasComunes] = useState('');
  const [areasComunesDetalle, setAreasComunesDetalle] = useState('');
  const [estadoAmoblado, setEstadoAmoblado] = useState('');
  const [amobladoDetalle, setAmobladoDetalle] = useState('');
  const [cuartoBanoServicio, setCuartoBanoServicio] = useState('');
  const [mascotas, setMascotas] = useState('');
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [selectedNearbyKeys, setSelectedNearbyKeys] = useState<string[]>([]);
  const [nearbyDisplayName, setNearbyDisplayName] = useState<string | null>(null);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [esConstructora, setEsConstructora] = useState(false);
  const [omitirCertificadoVencido, setOmitirCertificadoVencido] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);
  const [clarifications, setClarifications] = useState('');

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedAdResponse | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [activeRepoPath, setActiveRepoPath] = useState<string | undefined>(undefined);
  const [activeSha, setActiveSha] = useState<string | undefined>(undefined);

  // UI feedback state
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [historialFilter, setHistorialFilter] = useState<
    'all' | 'meta' | 'no_meta' | 'suite' | 'venta' | 'alquiler'
  >('all');
  const [crmStatusFilter, setCrmStatusFilter] = useState<
    'all' | 'alta' | 'prospecto' | 'baja'
  >('all');
  const [copiedRowKey, setCopiedRowKey] = useState<string | null>(null);
  const [showBuildingDetails, setShowBuildingDetails] = useState(false);
  const [activeWindow, setActiveWindow] = useState<'anuncio' | 'whatsapp' | 'historial' | 'meta'>('historial');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('remax_theme_mode') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('remax_theme_mode', theme);
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.setAttribute('data-theme', 'light');
      }
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const [openedFromSuite] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('propertyId') || params.get('crmId'));
    } catch {
      return false;
    }
  });
  const [viewingRecord, setViewingRecord] = useState<PropertyRecord | null>(null);
  const [isEditingAd, setIsEditingAd] = useState(false);
  const [whatsappStatus, setWhatsappStatus] = useState<
    'idle' | 'loading' | 'needs_confirmation' | 'ready'
  >('idle');
  const [metaAdsStatus, setMetaAdsStatus] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [linkedCrmProperty, setLinkedCrmProperty] = useState<CrmProperty | null>(null);
  const [crmProperties, setCrmProperties] = useState<CrmProperty[]>([]);
  const [autoMatchedNotice, setAutoMatchedNotice] = useState<string | null>(null);
  const [isSyncingCrm, setIsSyncingCrm] = useState(false);
  const [crmSyncMessage, setCrmSyncMessage] = useState<string | null>(null);

  // Records & storage state
  const [records, setRecords] = useState<PropertyRecord[]>([]);
  const [storageInfo, setStorageInfo] = useState<StorageInfo>({
    mode: 'local',
    configured: false,
  });
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);

  const [authChecked, setAuthChecked] = useState(false);
  const [username, setUsername] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const whatsappRef = useRef<WhatsappWindowHandle>(null);
  const metaAdsRef = useRef<MetaAdsWindowHandle>(null);
  const hasAutoReconciledCrmRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);
  const saveInFlightRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const hasConsumedUrlPropertyRef = useRef(false);

  // Auto-lookup Radio 1 km when both exactAddress and district are entered
  function syncCurrentPropertyToMetaAds() {
    const areaParts = [
      areaTotal.trim() ? `Total: ${areaTotal.trim()} m²` : null,
      areaTechada.trim() ? `Techada: ${areaTechada.trim()} m²` : null,
      areaLibre.trim() ? `Libre: ${areaLibre.trim()} m²` : null,
    ].filter(Boolean);

    const condParts = [
      mascotas ? `Mascotas: ${mascotas}` : null,
      cuartoBanoServicio ? `Cuarto y baño de servicio: ${cuartoBanoServicio}` : null,
      piso ? `Piso: ${piso}` : null,
      ascensores ? `Ascensores: ${ascensores}` : null,
      estadoAmoblado
        ? `Amoblado: ${estadoAmoblado}${amobladoDetalle ? ` (${amobladoDetalle})` : ''}`
        : null,
    ].filter(Boolean);

    const metaData = metaAdsRef.current?.getMetaAdsData();
    metaAdsRef.current?.loadFromAppProperty({
      recordId: activeRecordId,
      rawDescription: result?.plainText || buildEnrichedRawInput(),
      existingMetaAds:
        records.find((r) => r.id === activeRecordId)?.metaAds || metaData,
      summary: {
        codigo: adId.trim() || result?.metadata?.operacion ? adId.trim() : '',
        tipoInmueble: tipoInmueble.trim() || result?.metadata?.tipoInmueble || '',
        operacion: operacion.trim() || result?.metadata?.operacion || '',
        distritoUbicacion: district.trim() || result?.metadata?.distrito || '',
        precioMoneda: precio.trim()
          ? `${moneda === 'PEN' ? 'S/' : 'USD'} ${precio.trim()}`
          : '',
        areas: areaParts.join(' · ') || result?.metadata?.areaTotal || '',
        dormitorios: habitaciones.trim() || result?.metadata?.habitaciones || '',
        banos: banos.trim() || result?.metadata?.banos || '',
        estacionamientos: cocheras.trim() || result?.metadata?.cocheras || '',
        antiguedad: calculateAntiguedad(antiguedad).label || '',
        areasComunes:
          tieneAreasComunes === 'Sí'
            ? areasComunesDetalle.trim() || 'Sí'
            : tieneAreasComunes,
        condiciones: condParts.join(' · '),
      },
    });
  }

  async function handleSaveMetaAdsToRecord(
    targetRecordId: string | null,
    metaAdsData: MetaAdsData
  ) {
    const recId = targetRecordId || activeRecordId;
    const existing = records.find((r) => r.id === recId);
    if (!existing) {
      throw new Error(
        'Primero guarda el inmueble en el Historial de Registros para poder adjuntar su campaña Meta Ads.'
      );
    }
    const updatedRecord: PropertyRecord = {
      ...existing,
      updatedAt: new Date().toISOString(),
      metaAds: metaAdsData,
    };
    const res = await fetch('/api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedRecord),
    });
    const data = (await res.json()) as { record?: PropertyRecord; error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo guardar en el registro.');
    }
    const saved = data.record || updatedRecord;
    const nextList = [saved, ...records.filter((r) => r.id !== saved.id)];
    setRecords(nextList);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextList));
  }

  useEffect(() => {
    async function initAuth() {
      try {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const ssoToken = hashParams.get('sso');
        if (ssoToken) {
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search
          );
          const ssoRes = await fetch('/api/auth/sso', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ token: ssoToken }),
          });
          if (ssoRes.ok) {
            const ssoData = (await ssoRes.json().catch(() => ({}))) as {
              user?: { username?: string };
            };
            setUsername(ssoData?.user?.username || 'orusso');
            void loadRecords();
            void preloadCrmProperties(true);
            return;
          }
        }

        const res = await fetch('/api/auth/me', { credentials: 'include' });
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            user?: { username?: string };
          };
          setUsername(data?.user?.username || 'orusso');
          void loadRecords();
          void preloadCrmProperties(true);
        } else {
          setUsername(null);
        }
      } catch {
        setUsername(null);
      } finally {
        setAuthChecked(true);
      }
    }

    void initAuth();
  }, []);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setUsername(null);
  }

  async function preloadCrmProperties(applyUrlParam = true) {
    try {
      const res = await fetch('/api/crm');
      if (!res.ok) return;
      const data = (await res.json()) as { properties?: CrmProperty[] };
      const list = data.properties || [];
      setCrmProperties(list);
      if (applyUrlParam && !hasConsumedUrlPropertyRef.current) {
        const params = new URLSearchParams(window.location.search);
        const propId = params.get('propertyId');
        const requestedView = params.get('view');
        if (propId) {
          hasConsumedUrlPropertyRef.current = true;
          const match = list.find((p) => p.id === propId || p.systemId === propId);
          if (match) {
            handleSelectCrmProperty(match);
            if (requestedView === 'anuncio') {
              setActiveWindow('anuncio');
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // Sync precio/moneda to WhatsApp window automatically
  useEffect(() => {
    const formatted = precio.trim()
      ? `${moneda === 'PEN' ? 'S/' : 'USD'} ${precio.trim()}`
      : '';
    whatsappRef.current?.applyCrmData({ priceInfo: formatted });
  }, [moneda, precio]);

  // Auto-detect Suite/CRM ID when address, owner, or district matches a Suite record (only on brand-new unsaved listings)
  useEffect(() => {
    if (activeRecordId || result || linkedCrmProperty || adId.trim() || crmProperties.length === 0) return;

    const normAddr = normalizeForSearch(exactAddress);
    const normOwner = normalizeForSearch(ownerName);
    const normDist = normalizeForSearch(district);

    if (normAddr.length < 5 && normOwner.length < 4) return;

    const match = crmProperties.find((p) => {
      const pAddr = normalizeForSearch(p.address);
      const pOwner = normalizeForSearch(p.ownerName);
      const pDist = normalizeForSearch(p.district);

      const addrMatch =
        normAddr.length >= 5 &&
        pAddr.length >= 5 &&
        (pAddr.includes(normAddr) || normAddr.includes(pAddr));

      const ownerMatch =
        normOwner.length >= 4 &&
        pOwner.length >= 4 &&
        (pOwner.includes(normOwner) || normOwner.includes(pOwner)) &&
        (!normDist || !pDist || pDist === normDist);

      return addrMatch || ownerMatch;
    });

    if (match) {
      const detectedId = match.systemId || match.id;
      handleSelectCrmProperty(match, `ID cargado desde Suite: ${detectedId}`);
    }
  }, [exactAddress, ownerName, district, adId, linkedCrmProperty, crmProperties]);

  // Auto-link and auto-import all CRM Cartera records on load
  useEffect(() => {
    if (
      !authChecked ||
      !username ||
      isLoadingRecords ||
      crmProperties.length === 0 ||
      hasAutoReconciledCrmRef.current
    ) {
      return;
    }
    hasAutoReconciledCrmRef.current = true;

    async function reconcileCrmRecords() {
      const currentRecords = [...records];
      let changed = false;

      for (const prop of crmProperties) {
        const normSysId = normalizeForSearch(prop.systemId || prop.id || '');
        const normAddr = normalizeForSearch(prop.address || '');
        const normDist = normalizeForSearch(prop.district || '');

        const matchIdx = currentRecords.findIndex((r) => {
          if (prop.id && r.suitePropertyId === prop.id) return true;
          if (normSysId && normalizeForSearch(r.adId || '') === normSysId) return true;
          if (
            normAddr.length >= 5 &&
            normalizeForSearch(r.exactAddress || '') === normAddr &&
            (!normDist || normalizeForSearch(r.district || '') === normDist)
          ) {
            return true;
          }
          return false;
        });

        if (matchIdx >= 0) {
          const existing = currentRecords[matchIdx];
          const nextCrmStatus = normalizeCrmStatus(prop.status) || undefined;
          const nextDistrict = prop.district ? toTitleCase(prop.district) : existing.district;
          const nextAddress = prop.address ? toTitleCase(prop.address) : existing.exactAddress;
          const nextOwner = prop.ownerName ? toTitleCase(prop.ownerName) : existing.ownerName;
          const nextOperacion = prop.operationType ? toTitleCase(prop.operationType) : existing.operacion;
          const nextTipo = prop.propertyType ? toTitleCase(prop.propertyType) : existing.tipoInmueble;
          const nextMoneda: 'USD' | 'PEN' = prop.currency === 'PEN' ? 'PEN' : existing.moneda || 'USD';
          const nextPrecio = prop.price ? String(prop.price) : existing.precio;
          const nextArea = prop.sqft ? String(prop.sqft) : existing.areaTotal;
          const nextBeds = prop.beds ? String(prop.beds) : existing.habitaciones;
          const nextBaths = prop.baths ? String(prop.baths) : existing.banos;
          const nextParking =
            prop.parkingSpots !== undefined && prop.parkingSpots !== null
              ? String(prop.parkingSpots)
              : existing.cocheras;
          const nextDeposits =
            prop.deposits !== undefined && prop.deposits !== null
              ? String(prop.deposits)
              : existing.depositos;
          const nextAnio = prop.anioConstruccion || existing.anioConstruccion;

          const needsUpdate =
            !existing.suiteLinked ||
            !existing.suitePropertyId ||
            !existing.adId ||
            (nextCrmStatus && existing.crmStatus !== nextCrmStatus) ||
            nextDistrict !== existing.district ||
            nextAddress !== existing.exactAddress ||
            nextOwner !== existing.ownerName ||
            nextPrecio !== existing.precio ||
            nextMoneda !== existing.moneda ||
            nextArea !== existing.areaTotal ||
            nextBeds !== existing.habitaciones ||
            nextBaths !== existing.banos ||
            nextParking !== existing.cocheras ||
            nextDeposits !== existing.depositos ||
            nextAnio !== existing.anioConstruccion;

          if (needsUpdate) {
            const updatedRec: PropertyRecord = {
              ...existing,
              suiteLinked: true,
              suitePropertyId: prop.id,
              crmStatus: nextCrmStatus || existing.crmStatus,
              adId: existing.adId || prop.systemId || prop.id,
              ownerName: nextOwner,
              district: nextDistrict,
              exactAddress: nextAddress,
              operacion: nextOperacion,
              tipoInmueble: nextTipo,
              moneda: nextMoneda,
              precio: nextPrecio,
              areaTotal: nextArea,
              areaTechada: existing.areaTechada || nextArea,
              habitaciones: nextBeds,
              banos: nextBaths,
              cocheras: nextParking,
              depositos: nextDeposits,
              anioConstruccion: nextAnio,
              antiguedad: nextAnio ? calculateAntiguedad(nextAnio).label : existing.antiguedad,
            };
            currentRecords[matchIdx] = updatedRec;
            changed = true;
            try {
              await fetch('/api/records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedRec),
              });
            } catch {
              // ignore background sync error
            }
          }
        } else {
          const nowIso = new Date().toISOString();
          const newId = prop.id ? `crm-${prop.id}` : `crm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const newRec: PropertyRecord = {
            id: newId,
            createdAt: nowIso,
            updatedAt: nowIso,
            title:
              prop.adTitle ||
              prop.title ||
              `${prop.propertyType ? toTitleCase(prop.propertyType) : 'Inmueble'} en ${prop.district ? toTitleCase(prop.district) : 'Lima'}`,
            sections: prop.adSections || [],
            plainText: prop.adPlainText || '',
            rawInput: prop.notes || '',
            sources: [],
            esConstructora: false,
            omitirCertificadoVencido: false,
            metadata: {
              operacion: prop.operationType ? toTitleCase(prop.operationType) : undefined,
              tipoInmueble: prop.propertyType ? toTitleCase(prop.propertyType) : undefined,
              distrito: prop.district ? toTitleCase(prop.district) : undefined,
              areaTotal: prop.sqft ? `${prop.sqft} m²` : undefined,
              habitaciones: prop.beds ? String(prop.beds) : undefined,
              banos: prop.baths ? String(prop.baths) : undefined,
              cocheras: prop.parkingSpots !== undefined && prop.parkingSpots !== null ? String(prop.parkingSpots) : undefined,
              depositos: prop.deposits !== undefined && prop.deposits !== null ? String(prop.deposits) : undefined,
            },
            adId: prop.systemId || prop.id,
            suiteLinked: true,
            suitePropertyId: prop.id,
            crmStatus: normalizeCrmStatus(prop.status) || 'alta',
            district: prop.district ? toTitleCase(prop.district) : undefined,
            exactAddress: prop.address ? toTitleCase(prop.address) : undefined,
            ownerName: prop.ownerName ? toTitleCase(prop.ownerName) : undefined,
            areaTotal: prop.sqft ? String(prop.sqft) : undefined,
            areaTechada: prop.sqft ? String(prop.sqft) : undefined,
            operacion: prop.operationType ? toTitleCase(prop.operationType) : undefined,
            tipoInmueble: prop.propertyType ? toTitleCase(prop.propertyType) : undefined,
            moneda: prop.currency === 'PEN' ? 'PEN' : 'USD',
            precio: prop.price ? String(prop.price) : undefined,
            habitaciones: prop.beds ? String(prop.beds) : undefined,
            banos: prop.baths ? String(prop.baths) : undefined,
            cocheras: prop.parkingSpots !== undefined && prop.parkingSpots !== null ? String(prop.parkingSpots) : undefined,
            depositos: prop.deposits !== undefined && prop.deposits !== null ? String(prop.deposits) : undefined,
            anioConstruccion: prop.anioConstruccion || undefined,
            antiguedad: prop.anioConstruccion ? calculateAntiguedad(prop.anioConstruccion).label : undefined,
            whatsappMessage: prop.whatsappMessage || undefined,
          };
          currentRecords.unshift(newRec);
          changed = true;
          try {
            const res = await fetch('/api/records', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(newRec),
            });
            if (res.ok) {
              const savedData = (await res.json()) as { record?: PropertyRecord };
              if (savedData.record) {
                currentRecords[0] = savedData.record;
              }
            }
          } catch {
            // ignore background sync error
          }
        }
      }

      if (changed) {
        const sorted = sortRecordsByIdDesc(currentRecords);
        setRecords(sorted);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sorted));
      }
    }

    void reconcileCrmRecords();
  }, [authChecked, username, isLoadingRecords, crmProperties]);

  function handleSelectCrmProperty(prop: CrmProperty, autoNotice?: string) {
    skipNextAutoSaveRef.current = true;
    setLinkedCrmProperty(prop);
    setCrmSyncMessage(null);
    setAutoMatchedNotice(autoNotice || null);
    setError(null);

    setAdId(prop.systemId || prop.id);
    setOperacion(prop.operationType ? toTitleCase(prop.operationType) : '');
    setTipoInmueble(prop.propertyType ? toTitleCase(prop.propertyType) : '');
    setMoneda(prop.currency === 'PEN' ? 'PEN' : 'USD');
    setPrecio(prop.price ? String(prop.price) : '');
    setDistrict(prop.district ? toTitleCase(prop.district) : '');
    setExactAddress(
      prop.address ? toTitleCase(prop.address) : ''
    );
    setOwnerName(prop.ownerName ? toTitleCase(prop.ownerName) : '');
    setAreaTotal(prop.sqft ? String(prop.sqft) : '');
    setAreaTechada(prop.sqft ? String(prop.sqft) : '');
    setHabitaciones(prop.beds ? String(prop.beds) : '');
    setBanos(prop.baths ? String(prop.baths) : '');
    setCocheras(
      prop.parkingSpots !== undefined && prop.parkingSpots !== null
        ? String(prop.parkingSpots)
        : ''
    );
    setDepositos(
      prop.deposits !== undefined && prop.deposits !== null
        ? String(prop.deposits)
        : ''
    );
    setAntiguedad(prop.anioConstruccion || '');

    setRawInput(prop.notes ? prop.notes : '');

    if (prop.mapsIntelligence?.nearbyAmenities && prop.mapsIntelligence.nearbyAmenities.length > 0) {
      const parseDistMeters = (dStr: string): number => {
        const s = String(dStr || '').toLowerCase().trim();
        const num = parseFloat(s.replace(',', '.').replace(/[^\d.]/g, '')) || 0;
        if (s.includes('km')) return Math.round(num * 1000);
        return Math.round(num);
      };
      const mappedPlaces: NearbyPlace[] = prop.mapsIntelligence.nearbyAmenities
        .filter((a) => a?.name)
        .map((a) => ({
          name: a.name,
          category: a.type || 'Referencia',
          distanceMeters: parseDistMeters(a.distance),
        }));
      setNearbyPlaces(mappedPlaces);
      setSelectedNearbyKeys(mappedPlaces.map((p) => `${p.category}:${p.name}`));
      if (prop.mapsIntelligence.summary) {
        setNearbyDisplayName(prop.mapsIntelligence.summary);
      }
    }

    const formattedPrice = prop.price
      ? `${prop.currency === 'PEN' ? 'S/' : 'USD'} ${prop.price.toLocaleString()}`
      : '';

    whatsappRef.current?.applyCrmData({
      priceInfo: formattedPrice,
      listingUrl: prop.listingUrl || '',
      videoUrl: prop.videoUrl || '',
      existingMessage: prop.whatsappMessage,
    });

    if (prop.adTitle && prop.adSections && prop.adSections.length > 0) {
      setResult({
        status: 'ready',
        title: prop.adTitle,
        sections: prop.adSections,
        plainText: prop.adPlainText || '',
        sources: [],
      });
    } else {
      setResult(null);
    }

    const existingRec = records.find(
      (r) =>
        (prop.id && r.suitePropertyId === prop.id) ||
        (prop.systemId && r.adId === prop.systemId)
    );
    if (existingRec) {
      setActiveRecordId(existingRec.id);
      setActiveRepoPath(existingRec.repoPath);
      setActiveSha(existingRec.sha);
    } else {
      const nowIso = new Date().toISOString();
      const newId = prop.id
        ? `crm-${prop.id}`
        : typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `crm-${Date.now()}`;
      const draftRecord: PropertyRecord = {
        id: newId,
        createdAt: nowIso,
        updatedAt: nowIso,
        title: prop.adTitle || prop.title || `${prop.propertyType || 'Inmueble'} en ${prop.district || 'Lima'}`,
        sections: prop.adSections || [],
        plainText: prop.adPlainText || '',
        rawInput: prop.notes || '',
        metadata: {
          operacion: prop.operationType ? toTitleCase(prop.operationType) : undefined,
          tipoInmueble: prop.propertyType ? toTitleCase(prop.propertyType) : undefined,
          distrito: prop.district ? toTitleCase(prop.district) : undefined,
          areaTotal: prop.sqft ? `${prop.sqft} m²` : undefined,
          habitaciones: prop.beds ? String(prop.beds) : undefined,
          banos: prop.baths ? String(prop.baths) : undefined,
          cocheras: prop.parkingSpots !== undefined && prop.parkingSpots !== null ? String(prop.parkingSpots) : undefined,
          depositos: prop.deposits !== undefined && prop.deposits !== null ? String(prop.deposits) : undefined,
        },
        district: prop.district ? toTitleCase(prop.district) : undefined,
        exactAddress: prop.address ? toTitleCase(prop.address) : undefined,
        antiguedad: prop.anioConstruccion || undefined,
        areaTechada: prop.sqft ? String(prop.sqft) : undefined,
        moneda: prop.currency === 'PEN' ? 'PEN' : 'USD',
        precio: prop.price ? String(prop.price) : undefined,
        habitaciones: prop.beds ? String(prop.beds) : undefined,
        banos: prop.baths ? String(prop.baths) : undefined,
        cocheras: prop.parkingSpots !== undefined && prop.parkingSpots !== null ? String(prop.parkingSpots) : undefined,
        depositos: prop.deposits !== undefined && prop.deposits !== null ? String(prop.deposits) : undefined,
        adId: prop.systemId || prop.id,
        ownerName: prop.ownerName ? toTitleCase(prop.ownerName) : undefined,
        whatsappMessage: prop.whatsappMessage || undefined,
        suiteLinked: true,
        suitePropertyId: prop.id,
        sources: [],
        esConstructora: false,
        omitirCertificadoVencido: false,
      };
      setActiveRecordId(newId);
      setRecords((prev) => {
        const next = [draftRecord, ...prev.filter((r) => r.id !== newId)];
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      void fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftRecord),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.record) {
            setRecords((prev) => {
              const next = [data.record, ...prev.filter((r) => r.id !== data.record.id)];
              try {
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
            setActiveRepoPath(data.record.repoPath);
            setActiveSha(data.record.sha);
          }
        })
        .catch(() => {});
    }
  }

  async function handleSyncToCrm() {
    setIsSyncingCrm(true);
    setCrmSyncMessage(null);
    setError(null);

    const waData = whatsappRef.current?.getExportData();

    try {
      const missingFieldPayload = {
        title: result?.title || 'Inmueble sin título',
        operationType: (operacion || result?.metadata?.operacion || 'venta').toLowerCase(),
        propertyType: tipoInmueble || result?.metadata?.tipoInmueble || 'Departamento',
        district: district.trim() || result?.metadata?.distrito || '',
        address: exactAddress.trim(),
        ownerName: ownerName.trim(),
        currency: moneda,
        price: parseFloat(precio.replace(/,/g, '')) || 0,
        sqft:
          parseFloat(areaTotal || areaTechada || result?.metadata?.areaTotal || '0') || 0,
        beds: parseInt(habitaciones || result?.metadata?.habitaciones || '0', 10) || 0,
        baths: parseFloat(banos || result?.metadata?.banos || '0') || 0,
        parkingSpots: parseInt(cocheras || result?.metadata?.cocheras || '0', 10) || 0,
        deposits: parseInt(depositos || result?.metadata?.depositos || '0', 10) || 0,
      };

      const payload = linkedCrmProperty
        ? {
            propertyId: linkedCrmProperty.id,
            systemId: adId.trim() || linkedCrmProperty.systemId,
            newProperty: missingFieldPayload,
            adTitle: result?.title,
            adPlainText: result?.plainText,
            adSections: result?.sections,
            whatsappMessage: waData?.whatsappMessage ?? undefined,
            listingUrl: waData?.listingUrl || undefined,
            videoUrl: waData?.videoUrl || undefined,
            anioConstruccion: antiguedad.trim() || undefined,
          }
        : {
            createIfMissing: true,
            systemId: adId.trim() || undefined,
            newProperty: missingFieldPayload,
            adTitle: result?.title,
            adPlainText: result?.plainText,
            adSections: result?.sections,
            whatsappMessage: waData?.whatsappMessage ?? undefined,
            listingUrl: waData?.listingUrl || undefined,
            videoUrl: waData?.videoUrl || undefined,
            anioConstruccion: antiguedad.trim() || undefined,
          };

      const res = await fetch('/api/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        propertyId?: string;
        systemId?: string;
        property?: CrmProperty;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Error al sincronizar con Suite / CRM.');
      }

      const resolvedSystemId = data.property?.systemId || data.systemId || '';
      if (resolvedSystemId) {
        setAdId(resolvedSystemId);
        setAutoMatchedNotice(`ID sincronizado desde Suite: ${resolvedSystemId}`);
      }

      if (data.property) {
        setLinkedCrmProperty(data.property);
        if (!district && data.property.district) setDistrict(toTitleCase(data.property.district));
        if (!ownerName && data.property.ownerName) setOwnerName(toTitleCase(data.property.ownerName));
        if (!antiguedad && data.property.anioConstruccion) setAntiguedad(data.property.anioConstruccion);
        if (!precio && data.property.price) {
          setMoneda(data.property.currency === 'PEN' ? 'PEN' : 'USD');
          setPrecio(String(data.property.price));
        }
      } else if (!linkedCrmProperty && data.propertyId) {
        setLinkedCrmProperty({
          id: data.propertyId,
          systemId: resolvedSystemId,
          title: result?.title || 'Nuevo inmueble',
          ownerName: '',
          operationType: result?.metadata?.operacion || 'venta',
          propertyType: result?.metadata?.tipoInmueble || 'Departamento',
          currency: 'USD',
          price: 0,
          address: exactAddress.trim(),
          district: result?.metadata?.distrito || '',
          province: '',
          beds: 0,
          baths: 0,
          sqft: 0,
          parkingSpots: 0,
          deposits: 0,
          status: 'alta',
          notes: '',
        });
      }

      // Also update matching saved record in Historial with the latest Suite ID & link status
      if (activeRecordId || resolvedSystemId) {
        setRecords((prev) => {
          const updated = prev.map((r) =>
            r.id === activeRecordId || (data.propertyId && r.suitePropertyId === data.propertyId)
              ? {
                  ...r,
                  adId: resolvedSystemId || r.adId,
                  suiteLinked: true,
                  suitePropertyId: data.propertyId || r.suitePropertyId,
                }
              : r
          );
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
          return updated;
        });
      }

      void preloadCrmProperties(false);

      setCrmSyncMessage(
        resolvedSystemId
          ? `Sincronizado con Suite (${resolvedSystemId})`
          : 'Sincronizado con Suite / CRM Cartera'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo sincronizar con Suite / CRM.'
      );
    } finally {
      setIsSyncingCrm(false);
    }
  }

  function scoreRecordCompleteness(r: PropertyRecord): number {
    let score = 0;
    if (r.metaAds?.primaryTexts?.length === 5) score += 10;
    if (r.whatsappMessage) score += 5;
    if (r.plainText?.trim()) score += 4;
    if (r.sections?.length) score += 2;
    if (r.suiteLinked || r.suitePropertyId) score += 1;
    return score;
  }

  function deduplicateRecords(list: PropertyRecord[]): {
    unique: PropertyRecord[];
    duplicates: PropertyRecord[];
  } {
    const byKey = new Map<string, PropertyRecord>();
    const duplicates: PropertyRecord[] = [];

    for (const item of list) {
      const normAd = normalizeForSearch(item.adId || '');
      const key = item.suitePropertyId
        ? `suite:${item.suitePropertyId}`
        : normAd
          ? `ad:${normAd}`
          : `id:${item.id}`;

      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, item);
        continue;
      }

      const itemScore = scoreRecordCompleteness(item);
      const existingScore = scoreRecordCompleteness(existing);
      const itemTime = new Date(item.updatedAt || item.createdAt || 0).getTime();
      const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();

      const itemWins =
        itemScore > existingScore || (itemScore === existingScore && itemTime > existingTime);

      const winner = itemWins ? item : existing;
      const loser = itemWins ? existing : item;

      const merged: PropertyRecord = {
        ...winner,
        metaAds: winner.metaAds || loser.metaAds,
        whatsappMessage: winner.whatsappMessage || loser.whatsappMessage,
        plainText: winner.plainText || loser.plainText,
        sections: winner.sections?.length ? winner.sections : loser.sections,
        suiteLinked: Boolean(winner.suiteLinked || loser.suiteLinked),
        suitePropertyId: winner.suitePropertyId || loser.suitePropertyId,
        crmStatus: winner.crmStatus || loser.crmStatus,
      };

      byKey.set(key, merged);
      duplicates.push(loser);
    }

    // Second pass by normalized adId in case one had suitePropertyId and another didn't
    const finalByAd = new Map<string, PropertyRecord>();
    const unique: PropertyRecord[] = [];
    for (const rec of byKey.values()) {
      const normAd = normalizeForSearch(rec.adId || '');
      if (!normAd) {
        unique.push(rec);
        continue;
      }
      const existing = finalByAd.get(normAd);
      if (!existing) {
        finalByAd.set(normAd, rec);
        continue;
      }
      const recScore = scoreRecordCompleteness(rec);
      const existingScore = scoreRecordCompleteness(existing);
      const recTime = new Date(rec.updatedAt || rec.createdAt || 0).getTime();
      const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
      const recWins = recScore > existingScore || (recScore === existingScore && recTime > existingTime);
      const winner = recWins ? rec : existing;
      const loser = recWins ? existing : rec;
      finalByAd.set(normAd, {
        ...winner,
        metaAds: winner.metaAds || loser.metaAds,
        whatsappMessage: winner.whatsappMessage || loser.whatsappMessage,
        plainText: winner.plainText || loser.plainText,
        sections: winner.sections?.length ? winner.sections : loser.sections,
        suiteLinked: Boolean(winner.suiteLinked || loser.suiteLinked),
        suitePropertyId: winner.suitePropertyId || loser.suitePropertyId,
        crmStatus: winner.crmStatus || loser.crmStatus,
      });
      duplicates.push(loser);
    }

    return {
      unique: [...unique, ...finalByAd.values()],
      duplicates,
    };
  }

  async function loadRecords() {
    setIsLoadingRecords(true);
    try {
      const res = await fetch('/api/records');
      if (res.ok) {
        const data = (await res.json()) as {
          records: PropertyRecord[];
          storage: StorageInfo;
        };
        setStorageInfo(data.storage);
        if (data.storage.mode === 'firestore' || data.storage.mode === 'github' || data.records.length > 0) {
          const { unique, duplicates } = deduplicateRecords(data.records);
          const sorted = sortRecordsByIdDesc(unique);
          setRecords(sorted);
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sorted));
          for (const dup of duplicates) {
            if (dup.id || dup.repoPath) {
              void fetch('/api/records', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: dup.id, repoPath: dup.repoPath, sha: dup.sha }),
              }).catch(() => {});
            }
          }
          return;
        }
      }
    } catch {
      // Fallback to localStorage below
    } finally {
      setIsLoadingRecords(false);
    }

    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        const { unique } = deduplicateRecords(JSON.parse(cached) as PropertyRecord[]);
        setRecords(sortRecordsByIdDesc(unique));
      }
    } catch {
      setRecords([]);
    }
  }

  async function handleFileSelect(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    try {
      const processed = await Promise.all(Array.from(files).map(processUploadedFile));
      setAttachments((prev) => [...prev, ...processed]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo leer uno de los archivos adjuntos.'
      );
    }
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  // Local nearby lookup removed: geolocation now syncs directly from CRM Cartera (mapsIntelligence)

  function buildEnrichedRawInput(): string {
    const selectedPlaces = nearbyPlaces.filter((p) =>
      selectedNearbyKeys.includes(`${p.category}:${p.name}`)
    );
    const nearbyLines =
      selectedPlaces.length > 0
        ? [
            'ENTORNO VERIFICADO POR GEOLOCALIZACIÓN EN RADIO DE 1 KM (DISTANCIAS EN LÍNEA RECTA · FUENTE: OPENSTREETMAP):',
            ...selectedPlaces.map(
              (p) =>
                `- ${p.category}: ${p.name} (${p.distanceMeters} m en línea recta)`
            ),
          ].join('\n')
        : null;

    const geo = linkedCrmProperty?.mapsIntelligence;
    const geoLines = geo
      ? [
          'INTELIGENCIA GEOESPACIAL Y ENTORNO (DESDE CRM CARTERA):',
          geo.summary ? `Síntesis de ubicación: ${geo.summary}` : null,
          geo.walkScore ? `Índice de caminabilidad: ${geo.walkScore}/100` : null,
          geo.transitScore ? `Índice de transporte: ${geo.transitScore}/100` : null,
          Array.isArray(geo.nearbyAmenities) && geo.nearbyAmenities.length > 0
            ? [
                'Puntos de interés y equipamiento urbano cercanos:',
                ...geo.nearbyAmenities.map(
                  (a) => `- ${a.type}: ${a.name} (${a.distance})`
                ),
              ].join('\n')
            : null,
          geo.marketInsights?.trend
            ? `Tendencia de zona: ${geo.marketInsights.trend}${geo.marketInsights.yearOverYearGrowth ? ` (plusvalía ${geo.marketInsights.yearOverYearGrowth})` : ''}`
            : null,
        ]
          .filter(Boolean)
          .join('\n')
      : null;

    const antiguedadCalc = calculateAntiguedad(antiguedad);
    const formattedPrice = precio.trim()
      ? `${moneda === 'PEN' ? 'S/' : 'USD'} ${precio.trim()}`
      : null;

    const structured = [
      adId.trim() ? `ID del anuncio / Sigi: ${adId.trim()}` : null,
      operacion.trim() ? `Tipo de operación: ${operacion.trim()}` : null,
      tipoInmueble.trim() ? `Tipo de inmueble: ${tipoInmueble.trim()}` : null,
      formattedPrice ? `Precio: ${formattedPrice}` : null,
      district.trim() ? `Distrito: ${toTitleCase(district.trim())}` : null,
      areaTotal.trim() ? `Área total: ${areaTotal.trim()} m²` : null,
      areaTechada.trim() ? `Área techada: ${areaTechada.trim()} m²` : null,
      areaLibre.trim() ? `Área libre: ${areaLibre.trim()} m²` : null,
      antiguedadCalc.label
        ? `Antigüedad calculada al ${new Date().getFullYear()}: ${antiguedadCalc.label}`
        : null,
      habitaciones.trim() ? `Habitaciones: ${habitaciones.trim()}` : null,
      banos.trim() ? `Baños: ${banos.trim()}` : null,
      cocheras.trim() ? `Cocheras: ${cocheras.trim()}` : null,
      depositos.trim() ? `Depósitos: ${depositos.trim()}` : null,
      piso.trim() ? `Piso en que se encuentra: ${piso.trim()}` : null,
      ascensores.trim() ? `Cantidad de ascensores: ${ascensores.trim()}` : null,
      tieneAreasComunes
        ? `Áreas comunes: ${tieneAreasComunes}${
            tieneAreasComunes === 'Sí' && areasComunesDetalle.trim()
              ? ` (${areasComunesDetalle.trim()})`
              : ''
          }`
        : null,
      estadoAmoblado
        ? `Amoblado: ${estadoAmoblado}${
            estadoAmoblado !== 'Sin amoblar' && amobladoDetalle.trim()
              ? ` (Incluye: ${amobladoDetalle.trim()})`
              : ''
          }`
        : null,
      cuartoBanoServicio ? `Cuarto y baño de servicio: ${cuartoBanoServicio}` : null,
      mascotas ? `Se aceptan mascotas: ${mascotas}` : null,
      nearbyLines,
      geoLines,
    ].filter(Boolean);

    return [...structured, rawInput.trim()].filter(Boolean).join('\n');
  }

  async function handleGenerateBoth() {
    const enriched = buildEnrichedRawInput();
    if (!enriched && attachments.length === 0) {
      setError('Ingresa los datos del inmueble o adjunta una ficha, PDF o imagen.');
      return;
    }

    const areaParts = [
      areaTotal.trim() ? `Total: ${areaTotal.trim()} m²` : null,
      areaTechada.trim() ? `Techada: ${areaTechada.trim()} m²` : null,
      areaLibre.trim() ? `Libre: ${areaLibre.trim()} m²` : null,
    ].filter(Boolean);

    const condParts = [
      mascotas ? `Mascotas: ${mascotas}` : null,
      cuartoBanoServicio ? `Cuarto y baño de servicio: ${cuartoBanoServicio}` : null,
      piso ? `Piso: ${piso}` : null,
      ascensores ? `Ascensores: ${ascensores}` : null,
      estadoAmoblado
        ? `Amoblado: ${estadoAmoblado}${amobladoDetalle ? ` (${amobladoDetalle})` : ''}`
        : null,
    ].filter(Boolean);

    const [adRes, metaRes] = await Promise.all([
      handleGenerate(false, true),
      metaAdsRef.current?.triggerGenerate({
        recordId: activeRecordId,
        rawDescription: enriched,
        summary: {
          codigo: adId.trim(),
          tipoInmueble: tipoInmueble.trim(),
          operacion: operacion.trim(),
          distritoUbicacion: district.trim(),
          precioMoneda: precio.trim()
            ? `${moneda === 'PEN' ? 'S/' : 'USD'} ${precio.trim()}`
            : '',
          areas: areaParts.join(' · '),
          dormitorios: habitaciones.trim(),
          banos: banos.trim(),
          estacionamientos: cocheras.trim(),
          antiguedad: calculateAntiguedad(antiguedad).label || '',
          areasComunes:
            tieneAreasComunes === 'Sí'
              ? areasComunesDetalle.trim() || 'Sí'
              : tieneAreasComunes,
          condiciones: condParts.join(' · '),
        },
      }),
    ]);

    if (adRes?.status === 'ready' && adRes.title && adRes.sections) {
      await persistRecord(adRes, metaRes);
    }
  }

  async function handleGenerate(withClarifications = false, skipAutoSave = false): Promise<GeneratedAdResponse | null> {
    const enriched = buildEnrichedRawInput();
    if (!enriched && attachments.length === 0) {
      setError('Ingresa los datos del inmueble o adjunta una ficha, PDF o imagen.');
      return null;
    }

    setError(null);
    setSaveMessage(null);
    setIsGenerating(true);

    try {
      const fullAddressForSearch = [exactAddress.trim(), district.trim()]
        .filter(Boolean)
        .join(', ');

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawInput: enriched,
          exactAddress: fullAddressForSearch || undefined,
          esConstructora,
          omitirCertificadoVencido,
          clarifications: withClarifications ? clarifications.trim() : undefined,
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            base64Data: a.base64Data,
            extractedText: a.extractedText,
          })),
        }),
      });

      const data = (await res.json()) as GeneratedAdResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Error al generar el anuncio.');
      }

      setResult(data);
      if (data.status === 'ready') {
        setClarifications('');
        if (!skipAutoSave) {
          await persistRecord(data);
        }
      }
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado al redactar.');
      return null;
    } finally {
      setIsGenerating(false);
    }
  }

  async function persistRecord(
    adOverride?: GeneratedAdResponse,
    metaOverride?: MetaAdsData
  ) {
    const targetResult = adOverride || result;
    if (!targetResult || targetResult.status !== 'ready' || !targetResult.title || !targetResult.sections) {
      return;
    }
    setIsSaving(true);
    setSaveMessage(null);

    const now = new Date().toISOString();
    const normAdId = normalizeForSearch(adId);
    const normAddr = normalizeForSearch(exactAddress);
    const normDist = normalizeForSearch(district);

    const existingRecord =
      records.find((r) => activeRecordId && r.id === activeRecordId) ||
      records.find((r) => {
        if (linkedCrmProperty?.id && r.suitePropertyId === linkedCrmProperty.id) return true;
        if (normAdId && normalizeForSearch(r.adId || '') === normAdId) return true;
        if (
          normAddr.length >= 5 &&
          normalizeForSearch(r.exactAddress || '') === normAddr &&
          (!normDist || normalizeForSearch(r.district || '') === normDist)
        ) {
          return true;
        }
        return false;
      });

    const id =
      existingRecord?.id ||
      activeRecordId ||
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const waData = whatsappRef.current?.getExportData();

    const record: PropertyRecord = {
      id,
      createdAt: existingRecord?.createdAt || now,
      updatedAt: now,
      title: targetResult.title,
      sections: targetResult.sections,
      plainText: targetResult.plainText || '',
      sources: targetResult.sources || [],
      metadata: targetResult.metadata || {},
      rawInput,
      exactAddress: exactAddress.trim() || undefined,
      district: district.trim() || undefined,
      areaTotal: areaTotal.trim() || undefined,
      areaTechada: areaTechada.trim() || undefined,
      areaLibre: areaLibre.trim() || undefined,
      anioConstruccion: antiguedad.trim() || undefined,
      antiguedad: calculateAntiguedad(antiguedad).label || undefined,
      operacion: operacion.trim() || undefined,
      tipoInmueble: tipoInmueble.trim() || undefined,
      moneda,
      precio: precio.trim() || undefined,
      habitaciones: habitaciones.trim() || undefined,
      banos: banos.trim() || undefined,
      cocheras: cocheras.trim() || undefined,
      depositos: depositos.trim() || undefined,
      tieneAreasComunes: tieneAreasComunes || undefined,
      areasComunesDetalle: areasComunesDetalle.trim() || undefined,
      ascensores: ascensores.trim() || undefined,
      estadoAmoblado: estadoAmoblado || undefined,
      amobladoDetalle: amobladoDetalle.trim() || undefined,
      cuartoBanoServicio: cuartoBanoServicio || undefined,
      piso: piso.trim() || undefined,
      mascotas: mascotas || undefined,
      adId: adId.trim() || undefined,
      ownerName: ownerName.trim() || undefined,
      whatsappMessage: waData?.whatsappMessage || existingRecord?.whatsappMessage || undefined,
      suiteLinked: Boolean(linkedCrmProperty || existingRecord?.suiteLinked),
      suitePropertyId: linkedCrmProperty?.id || existingRecord?.suitePropertyId,
      metaAds: metaOverride || metaAdsRef.current?.getMetaAdsData() || existingRecord?.metaAds,
      esConstructora,
      omitirCertificadoVencido,
      repoPath: existingRecord?.repoPath || activeRepoPath,
      sha: existingRecord?.sha || activeSha,
    };

    try {
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
      const data = (await res.json()) as {
        record?: PropertyRecord;
        mode?: 'firestore' | 'github' | 'local';
        error?: string;
      };
      if (!res.ok) {
        const updated = [record, ...records.filter((r) => r.id !== id)];
        setRecords(updated);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
        setActiveRecordId(id);
        return;
      }
      const saved = data.record || record;
      const updated = [saved, ...records.filter((r) => r.id !== saved.id)];
      setRecords(updated);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
      setActiveRecordId(saved.id);
      setActiveRepoPath(saved.repoPath);
      setActiveSha(saved.sha);
      setSaveMessage(
        data.mode === 'firestore' || data.mode === 'github'
          ? 'Guardado automáticamente en Firestore'
          : 'Guardado automáticamente'
      );
      if (linkedCrmProperty || existingRecord?.suitePropertyId) {
        void handleSyncToCrm();
      }
    } catch {
      // ignore silent auto-save error
    } finally {
      setIsSaving(false);
    }
  }

  useEffect(() => {
    if (!result || result.status !== 'ready') return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void handleSaveRecord();
    }, 1800);
    return () => clearTimeout(timer);
  }, [
    result?.title,
    result?.plainText,
    precio,
    exactAddress,
    district,
    ownerName,
    areaTotal,
    areaTechada,
    areaLibre,
    habitaciones,
    banos,
    cocheras,
    depositos,
    antiguedad,
    adId,
  ]);

  async function handleSaveRecord() {
    if (!result || result.status !== 'ready' || !result.title || !result.sections) return;
    if (saveInFlightRef.current) {
      pendingSaveRef.current = true;
      return;
    }
    saveInFlightRef.current = true;
    setIsSaving(true);
    setSaveMessage(null);
    setError(null);

    const now = new Date().toISOString();
    const normAdId = normalizeForSearch(adId);
    const normAddr = normalizeForSearch(exactAddress);
    const normDist = normalizeForSearch(district);

    const existingRecord =
      records.find((r) => activeRecordId && r.id === activeRecordId) ||
      records.find((r) => {
        if (linkedCrmProperty?.id && r.suitePropertyId === linkedCrmProperty.id) return true;
        if (normAdId && normalizeForSearch(r.adId || '') === normAdId) return true;
        if (
          normAddr.length >= 5 &&
          normalizeForSearch(r.exactAddress || '') === normAddr &&
          (!normDist || normalizeForSearch(r.district || '') === normDist)
        ) {
          return true;
        }
        return false;
      });

    const id =
      existingRecord?.id ||
      activeRecordId ||
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const waData = whatsappRef.current?.getExportData();

    const record: PropertyRecord = {
      id,
      createdAt: existingRecord?.createdAt || now,
      updatedAt: now,
      title: result.title,
      sections: result.sections,
      plainText: result.plainText || '',
      sources: result.sources || [],
      metadata: result.metadata || {},
      rawInput,
      exactAddress: exactAddress.trim() || undefined,
      district: district.trim() || undefined,
      areaTotal: areaTotal.trim() || undefined,
      areaTechada: areaTechada.trim() || undefined,
      areaLibre: areaLibre.trim() || undefined,
      anioConstruccion: antiguedad.trim() || undefined,
      antiguedad: calculateAntiguedad(antiguedad).label || undefined,
      operacion: operacion.trim() || undefined,
      tipoInmueble: tipoInmueble.trim() || undefined,
      moneda,
      precio: precio.trim() || undefined,
      habitaciones: habitaciones.trim() || undefined,
      banos: banos.trim() || undefined,
      cocheras: cocheras.trim() || undefined,
      depositos: depositos.trim() || undefined,
      tieneAreasComunes: tieneAreasComunes || undefined,
      areasComunesDetalle: areasComunesDetalle.trim() || undefined,
      ascensores: ascensores.trim() || undefined,
      estadoAmoblado: estadoAmoblado || undefined,
      amobladoDetalle: amobladoDetalle.trim() || undefined,
      cuartoBanoServicio: cuartoBanoServicio || undefined,
      piso: piso.trim() || undefined,
      mascotas: mascotas || undefined,
      adId: adId.trim() || undefined,
      ownerName: ownerName.trim() || undefined,
      whatsappMessage: waData?.whatsappMessage || undefined,
      suiteLinked: Boolean(linkedCrmProperty || existingRecord?.suiteLinked),
      suitePropertyId: linkedCrmProperty?.id || existingRecord?.suitePropertyId,
      metaAds: metaAdsRef.current?.getMetaAdsData() || existingRecord?.metaAds,
      esConstructora,
      omitirCertificadoVencido,
      repoPath: existingRecord?.repoPath || activeRepoPath,
      sha: existingRecord?.sha || activeSha,
    };

    try {
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });

      const data = (await res.json()) as {
        record?: PropertyRecord;
        mode?: 'firestore' | 'github' | 'local';
        error?: string;
      };

      if (!res.ok) {
        // Still save in browser localStorage so user never loses work
        const updated = [record, ...records.filter((r) => r.id !== id)];
        setRecords(updated);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
        setActiveRecordId(id);
        throw new Error(data.error || 'No se pudo guardar en el servidor.');
      }

      const saved = data.record || record;
      const updated = sortRecordsByIdDesc([saved, ...records.filter((r) => r.id !== saved.id)]);
      setRecords(updated);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
      setActiveRecordId(saved.id);
      setActiveRepoPath(saved.repoPath);
      setActiveSha(saved.sha);
      setSaveMessage(
        data.mode === 'firestore' || data.mode === 'github'
          ? 'Guardado automáticamente en Firestore'
          : 'Guardado localmente'
      );
      if (linkedCrmProperty || saved.suitePropertyId) {
        void handleSyncToCrm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el registro.');
    } finally {
      setIsSaving(false);
      saveInFlightRef.current = false;
      if (pendingSaveRef.current) {
        pendingSaveRef.current = false;
        void handleSaveRecord();
      }
    }
  }

  async function handleDeleteRecord(record: PropertyRecord) {
    if (!confirm(`¿Eliminar el registro "${record.title}"?`)) return;
    try {
      if (record.id || record.repoPath) {
        await fetch('/api/records', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: record.id, repoPath: record.repoPath, sha: record.sha }),
        });
      }
      const updated = records.filter((r) => r.id !== record.id);
      setRecords(updated);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
      if (activeRecordId === record.id) {
        handleNewListing();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el registro.');
    }
  }

  function handleLoadRecord(record: PropertyRecord) {
    skipNextAutoSaveRef.current = true;
    const matchedCrm = crmProperties.find(
      (p) =>
        (record.suitePropertyId && p.id === record.suitePropertyId) ||
        (record.adId && normalizeForSearch(p.systemId || p.id) === normalizeForSearch(record.adId))
    );
    setLinkedCrmProperty(matchedCrm || null);
    setAutoMatchedNotice(null);
    setCrmSyncMessage(null);
    setActiveRecordId(record.id);
    setActiveRepoPath(record.repoPath);
    setActiveSha(record.sha);
    setRawInput(record.rawInput);
    setExactAddress(record.exactAddress ? toTitleCase(record.exactAddress) : '');
    setDistrict(record.district ? toTitleCase(record.district) : '');
    setAreaTotal(record.areaTotal || '');
    setAreaTechada(record.areaTechada || '');
    setAreaLibre(record.areaLibre || '');
    setAntiguedad(record.anioConstruccion || (record.antiguedad ? toTitleCase(record.antiguedad) : ''));
    setOperacion(record.operacion || record.metadata?.operacion || '');
    setTipoInmueble(record.tipoInmueble || record.metadata?.tipoInmueble || '');
    setMoneda(record.moneda === 'PEN' ? 'PEN' : 'USD');
    setPrecio(record.precio || '');
    setHabitaciones(record.habitaciones || record.metadata?.habitaciones || '');
    setBanos(record.banos || record.metadata?.banos || '');
    setCocheras(record.cocheras || record.metadata?.cocheras || '');
    setDepositos(record.depositos || record.metadata?.depositos || '');
    setTieneAreasComunes(record.tieneAreasComunes || '');
    setAreasComunesDetalle(record.areasComunesDetalle || '');
    setAscensores(record.ascensores || '');
    setEstadoAmoblado(record.estadoAmoblado || '');
    setAmobladoDetalle(record.amobladoDetalle || '');
    setCuartoBanoServicio(record.cuartoBanoServicio || '');
    setPiso(record.piso || '');
    setMascotas(record.mascotas || '');
    setAdId(record.adId || '');
    setOwnerName(record.ownerName ? toTitleCase(record.ownerName) : '');
    setEsConstructora(record.esConstructora);
    setOmitirCertificadoVencido(record.omitirCertificadoVencido);
    setAttachments([]);
    setClarifications('');
    setError(null);
    setSaveMessage(null);
    setResult({
      status: 'ready',
      title: record.title,
      sections: record.sections,
      plainText: record.plainText,
      sources: record.sources,
      metadata: record.metadata,
    });
    whatsappRef.current?.resetOutput();
    const formattedPrice = record.precio
      ? `${record.moneda === 'PEN' ? 'S/' : 'USD'} ${record.precio}`
      : '';
    whatsappRef.current?.applyCrmData({
      priceInfo: formattedPrice,
      listingUrl: matchedCrm?.listingUrl || '',
      videoUrl: matchedCrm?.videoUrl || '',
      existingMessage: record.whatsappMessage,
    });
    setIsEditingAd(false);
    setActiveWindow('anuncio');
    setIsDrawerOpen(false);
  }

  function rebuildPlainText(
    titleText: string,
    sectionsList: Array<{ heading: string; type: string; content: string[] }>
  ): string {
    const lines: string[] = [titleText, ''];
    for (const sec of sectionsList) {
      lines.push(sec.heading);
      for (const item of sec.content) {
        lines.push(sec.type === 'bullets' ? `• ${item}` : item);
      }
      lines.push('');
    }
    return lines.join('\n').trim();
  }

  function handleNewListing() {
    skipNextAutoSaveRef.current = true;
    setActiveRecordId(null);
    setActiveRepoPath(undefined);
    setActiveSha(undefined);
    setRawInput('');
    setAdId('');
    setExactAddress('');
    setOwnerName('');
    setDistrict('');
    setAreaTotal('');
    setAreaTechada('');
    setAreaLibre('');
    setAntiguedad('');
    setOperacion('');
    setTipoInmueble('');
    setMoneda('USD');
    setPrecio('');
    setHabitaciones('');
    setBanos('');
    setCocheras('');
    setDepositos('');
    setTieneAreasComunes('');
    setAreasComunesDetalle('');
    setAscensores('');
    setEstadoAmoblado('');
    setAmobladoDetalle('');
    setCuartoBanoServicio('');
    setPiso('');
    setMascotas('');
    setNearbyPlaces([]);
    setSelectedNearbyKeys([]);
    setNearbyDisplayName(null);
    setNearbyError(null);
    setLinkedCrmProperty(null);
    setAutoMatchedNotice(null);
    setCrmSyncMessage(null);
    setEsConstructora(false);
    setOmitirCertificadoVencido(false);
    setAttachments([]);
    setClarifications('');
    setResult(null);
    setError(null);
    setSaveMessage(null);
    setActiveWindow('anuncio');
    whatsappRef.current?.resetOutput();
  }

  async function handleCopy() {
    if (!result?.plainText) return;
    await navigator.clipboard.writeText(result.plainText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function normalizeCrmStatus(status?: string): 'alta' | 'prospecto' | 'baja' | null {
    const s = String(status || '').trim().toLowerCase();
    if (!s) return null;
    if (s === 'alta' || s === 'activo' || s === 'activos') return 'alta';
    if (s === 'prospecto' || s === 'prospectos') return 'prospecto';
    if (s === 'baja' || s === 'bajas') return 'baja';
    return null;
  }

  function getRecordCrmStatus(rec: PropertyRecord): 'alta' | 'prospecto' | 'baja' | null {
    const direct = normalizeCrmStatus(rec.crmStatus);
    if (direct) return direct;
    const match = crmProperties.find(
      (p) =>
        (rec.suitePropertyId && p.id === rec.suitePropertyId) ||
        (rec.adId && normalizeForSearch(p.systemId || p.id) === normalizeForSearch(rec.adId))
    );
    return match ? normalizeCrmStatus(match.status) : null;
  }

  const crmStatusCounts = useMemo(() => {
    let alta = 0;
    let prospecto = 0;
    let baja = 0;
    for (const r of records) {
      const st = getRecordCrmStatus(r);
      if (st === 'alta') alta += 1;
      else if (st === 'prospecto') prospecto += 1;
      else if (st === 'baja') baja += 1;
    }
    return { all: records.length, alta, prospecto, baja };
  }, [records, crmProperties]);

  function extractNumericId(id?: string): number | null {
    if (!id) return null;
    const trimmed = id.trim();
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
    const digits = trimmed.match(/\d+/g);
    if (!digits) return null;
    const joined = Number(digits.join(''));
    return Number.isFinite(joined) ? joined : null;
  }

  function sortRecordsByIdDesc(list: PropertyRecord[]): PropertyRecord[] {
    return [...list].sort((a, b) => {
      const idA = String(a.adId || '').trim();
      const idB = String(b.adId || '').trim();
      const numA = extractNumericId(idA);
      const numB = extractNumericId(idB);

      if (numA !== null && numB !== null && numA !== numB) {
        return numB - numA;
      }
      if (numB !== null && numA === null) return 1;
      if (numA !== null && numB === null) return -1;

      if (idA && idB && idA !== idB) {
        return idB.localeCompare(idA, undefined, { numeric: true, sensitivity: 'base' });
      }
      if (idB && !idA) return 1;
      if (idA && !idB) return -1;

      return (
        new Date(b.createdAt || b.updatedAt || 0).getTime() -
        new Date(a.createdAt || a.updatedAt || 0).getTime()
      );
    });
  }

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matching = records.filter((r) => {
        const matchesQuery =
          !q ||
          r.title.toLowerCase().includes(q) ||
          (r.adId || '').toLowerCase().includes(q) ||
          (r.ownerName || '').toLowerCase().includes(q) ||
          (r.district || r.metadata?.distrito || '').toLowerCase().includes(q) ||
          (r.metadata?.tipoInmueble || '').toLowerCase().includes(q) ||
          (r.metadata?.operacion || '').toLowerCase().includes(q);

        if (!matchesQuery) return false;

        if (crmStatusFilter !== 'all') {
          if (getRecordCrmStatus(r) !== crmStatusFilter) return false;
        }

        const hasMeta = Boolean(r.metaAds && r.metaAds.primaryTexts?.length === 5);
        const isSuite = Boolean(r.suiteLinked || r.suitePropertyId);
        const op = (r.operacion || r.metadata?.operacion || '').toLowerCase();

        if (historialFilter === 'meta') return hasMeta;
        if (historialFilter === 'no_meta') return !hasMeta;
        if (historialFilter === 'suite') return isSuite;
        if (historialFilter === 'venta') return op.includes('venta');
        if (historialFilter === 'alquiler') return op.includes('alquiler');
        return true;
      });
    return sortRecordsByIdDesc(matching);
  }, [records, searchQuery, historialFilter, crmStatusFilter, crmProperties]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm font-semibold text-slate-700">
        Verificando acceso...
      </div>
    );
  }

  if (!username) {
    return (
      <LoginScreen
        onSuccess={(u) => {
          setUsername(u);
          void loadRecords();
          void preloadCrmProperties(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto w-full max-w-[1920px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="rounded-lg bg-[#0B1F3A] px-2.5 py-1.5 flex items-center justify-center shadow-sm shrink-0">
              <img
                src="/remax-power-expo-logo.png"
                alt="RE/MAX Power Expo"
                className="h-6 sm:h-7 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">
                Descripción del Inmueble
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Redacción comercial inmobiliaria · Mercado Peruano
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs sm:text-sm font-semibold text-emerald-800">
              <Building2 className="h-4 w-4 text-emerald-700" />
              <span>{linkedCrmProperty ? `CRM: ${linkedCrmProperty.systemId || 'Vinculado'}` : 'CRM Sincronizado'}</span>
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-blue-600" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Claro' : 'Oscuro'}</span>
            </button>

            <a
              href="https://suite-inmobiliaria-remax.vercel.app"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              title="Regresar al Catálogo Maestro de la Suite"
            >
              <span>← Inicio Suite</span>
            </a>

            <button
              type="button"
              onClick={handleNewListing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#132f57] transition shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nuevo</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs sm:text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition"
              title={`Cerrar sesión (${username})`}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Window Switcher */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-[1920px] px-4 sm:px-6 lg:px-8 flex items-center gap-2 py-2 overflow-x-auto">
          {!openedFromSuite && (
            <button
              type="button"
              onClick={() => setActiveWindow('historial')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
                activeWindow === 'historial'
                  ? 'bg-[#0B1F3A] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <History className="h-4 w-4" />
              <span>Historial de Registros</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeWindow === 'historial'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {records.length}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveWindow('anuncio')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
              activeWindow === 'anuncio'
                ? 'bg-[#0B1F3A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Anuncio Inmobiliario (Word / PDF)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveWindow('whatsapp')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
              activeWindow === 'whatsapp'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            <span>Mensaje de WhatsApp</span>
            {whatsappStatus === 'loading' && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {whatsappStatus === 'needs_confirmation' && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeWindow === 'whatsapp'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                Confirmar
              </span>
            )}
            {whatsappStatus === 'ready' && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeWindow === 'whatsapp'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                Listo
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              syncCurrentPropertyToMetaAds();
              setActiveWindow('meta');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
              activeWindow === 'meta'
                ? 'bg-[#DC1C2E] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Megaphone className="h-4 w-4" />
            <span>Meta Ads</span>
            {metaAdsStatus === 'loading' && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {metaAdsStatus === 'ready' && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeWindow === 'meta'
                    ? 'bg-white/20 text-white'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                Listo
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1920px] px-4 sm:px-6 lg:px-8 py-5">
        {linkedCrmProperty && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-xs text-blue-900">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="h-4 w-4 text-blue-700 shrink-0" />
              <span className="truncate">
                Vinculado con Suite / CRM:{' '}
                <strong>
                  {linkedCrmProperty.systemId
                    ? `${linkedCrmProperty.systemId} · `
                    : ''}
                  {linkedCrmProperty.title}
                </strong>{' '}
                {linkedCrmProperty.district ? `(${linkedCrmProperty.district})` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                {isSyncingCrm ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                <span>{isSyncingCrm ? 'Sincronizando...' : (crmSyncMessage || 'Sincronización automática activa')}</span>
              </span>
            </div>
          </div>
        )}
        <div className={activeWindow === 'historial' ? 'block' : 'hidden'}>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Historial de Registros Guardados
                </h2>
                <p className="text-xs text-slate-500">
                  Consulta cualquier inmueble guardado, edita su anuncio o mensaje de WhatsApp y guarda los cambios en tu repositorio.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-80">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por título, distrito, ID o tipo..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
              {(
                [
                  { id: 'all', label: `Todos (${crmStatusCounts.all})`, activeCls: 'bg-[#0B1F3A] text-white', idleCls: 'bg-slate-100 text-slate-700 hover:bg-slate-200' },
                  { id: 'alta', label: `Activos (${crmStatusCounts.alta})`, activeCls: 'bg-emerald-600 text-white', idleCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' },
                  { id: 'prospecto', label: `Prospectos (${crmStatusCounts.prospecto})`, activeCls: 'bg-amber-600 text-white', idleCls: 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100' },
                  { id: 'baja', label: `Bajas (${crmStatusCounts.baja})`, activeCls: 'bg-red-600 text-white', idleCls: 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCrmStatusFilter(tab.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    crmStatusFilter === tab.id ? tab.activeCls : tab.idleCls
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `Todos (${records.length})` },
                  { id: 'meta', label: 'En campaña Meta' },
                  { id: 'no_meta', label: 'Sin campaña Meta' },
                  { id: 'suite', label: 'Vinculados Suite' },
                  { id: 'venta', label: 'Venta' },
                  { id: 'alquiler', label: 'Alquiler' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistorialFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    historialFilter === f.id
                      ? 'bg-[#0B1F3A] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {isLoadingRecords ? (
              <div className="flex items-center justify-center py-12 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="text-center py-12 text-sm text-slate-500">
                No hay registros guardados que coincidan con tu búsqueda.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                {/* Mobile Cards (< md) */}
                <div className="md:hidden divide-y divide-slate-200 bg-white">
                  {filteredRecords.map((rec) => {
                    const metrajeParts = [
                      rec.metadata?.areaTotal,
                      rec.areaTechada ? `Tech: ${rec.areaTechada} m²` : null,
                      rec.areaLibre ? `Lib: ${rec.areaLibre} m²` : null,
                    ].filter(Boolean);
                    const metrajeDisplay = metrajeParts.length > 0 ? metrajeParts.join(' · ') : '—';
                    const isSuiteLinked = Boolean(rec.suiteLinked || rec.suitePropertyId);
                    const hasMetaCampaign = Boolean(rec.metaAds && rec.metaAds.primaryTexts?.length === 5);
                    const antigLabel = calculateAntiguedad(rec.anioConstruccion || rec.antiguedad).label || '—';

                    return (
                      <div
                        key={`m-${rec.id}`}
                        onClick={() => setViewingRecord(rec)}
                        className={`p-3.5 space-y-2 cursor-pointer transition hover:bg-blue-50/60 ${
                          activeRecordId === rec.id ? 'bg-blue-50/70' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[#0B1F3A]">{rec.adId || '—'}</span>
                            {isSuiteLinked && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                <Check className="h-3 w-3" /> Suite
                              </span>
                            )}
                            {hasMetaCampaign && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-[#DC1C2E]">
                                <Megaphone className="h-3 w-3" /> Meta
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {new Date(rec.updatedAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 line-clamp-2">{rec.title}</div>
                        <div className="text-[11px] text-slate-600">
                          {rec.metadata?.operacion || '—'} · {rec.metadata?.tipoInmueble || '—'} · {rec.district || rec.metadata?.distrito || '—'} · {rec.ownerName || '—'}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {metrajeDisplay} · {rec.metadata?.habitaciones || '—'} Hab · {rec.metadata?.banos || '—'} Bañ · {rec.metadata?.cocheras || '—'} Coch · {rec.metadata?.depositos || '—'} Dep · {antigLabel}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void navigator.clipboard.writeText(rec.plainText);
                              setCopiedRowKey(`ad-${rec.id}`);
                              setTimeout(() => setCopiedRowKey(null), 1500);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700"
                          >
                            {copiedRowKey === `ad-${rec.id}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                            <span>Anuncio</span>
                          </button>
                          {rec.whatsappMessage && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void navigator.clipboard.writeText(rec.whatsappMessage!);
                                setCopiedRowKey(`wa-${rec.id}`);
                                setTimeout(() => setCopiedRowKey(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
                            >
                              {copiedRowKey === `wa-${rec.id}` ? <Check className="h-3 w-3" /> : <MessageCircle className="h-3 w-3" />}
                              <span>WA</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleLoadRecord(rec); }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F3A] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            <Pencil className="h-3 w-3" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); void handleDeleteRecord(rec); }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700"
                          >
                            <Trash2 className="h-3 w-3" /> Eliminar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) — zero horizontal scroll */}
                <table className="hidden md:table w-full table-fixed divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="w-[10%] px-3 py-3 text-left">ID / Estado</th>
                      <th className="w-[20%] px-3 py-3 text-left">Inmueble & Propietario</th>
                      <th className="w-[23%] px-3 py-3 text-left">Título del Anuncio</th>
                      <th className="w-[22%] px-3 py-3 text-left">Características</th>
                      <th className="w-[9%] px-3 py-3 text-left">Actualizado</th>
                      <th className="w-[16%] px-3 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredRecords.map((rec) => {
                      const metrajeParts = [
                        rec.metadata?.areaTotal,
                        rec.areaTechada ? `Tech: ${rec.areaTechada} m²` : null,
                        rec.areaLibre ? `Lib: ${rec.areaLibre} m²` : null,
                      ].filter(Boolean);
                      const metrajeDisplay =
                        metrajeParts.length > 0 ? metrajeParts.join(' · ') : '—';
                      const isSuiteLinked = Boolean(rec.suiteLinked || rec.suitePropertyId);
                      const recCrmStatus = getRecordCrmStatus(rec);
                      const hasMetaCampaign = Boolean(
                        rec.metaAds && rec.metaAds.primaryTexts?.length === 5
                      );
                      const antigLabel = calculateAntiguedad(rec.anioConstruccion || rec.antiguedad).label || '—';

                      return (
                        <tr
                          key={rec.id}
                          onClick={() => setViewingRecord(rec)}
                          title="Haz clic para ver y copiar los detalles sin editar"
                          className={`cursor-pointer transition hover:bg-blue-50/60 ${
                            activeRecordId === rec.id ? 'bg-blue-50/70' : ''
                          }`}
                        >
                          <td className="px-3 py-3 align-top space-y-1">
                            <div className="font-mono font-bold text-[#0B1F3A]">
                              {rec.adId || '—'}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {recCrmStatus === 'alta' && (
                                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                  Activo
                                </span>
                              )}
                              {recCrmStatus === 'prospecto' && (
                                <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                                  Prospecto
                                </span>
                              )}
                              {recCrmStatus === 'baja' && (
                                <span className="inline-flex items-center rounded-full bg-red-50 border border-red-200 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                                  Baja
                                </span>
                              )}
                              {isSuiteLinked ? (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                  <Check className="h-2.5 w-2.5" />
                                  <span>Suite</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                  Local
                                </span>
                              )}
                              {hasMetaCampaign && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 border border-red-200 px-1.5 py-0.5 text-[10px] font-bold text-[#DC1C2E]">
                                  <Megaphone className="h-2.5 w-2.5" />
                                  <span>Meta</span>
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-3 py-3 align-top space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {rec.metadata?.operacion && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                  {rec.metadata.operacion}
                                </span>
                              )}
                              <span className="font-semibold text-slate-800">
                                {rec.metadata?.tipoInmueble || '—'}
                              </span>
                            </div>
                            <div className="text-[11px] font-medium text-slate-700 truncate">
                              {rec.district || rec.metadata?.distrito || '—'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {rec.ownerName || '—'}
                            </div>
                          </td>

                          <td className="px-3 py-3 align-top text-slate-900 font-semibold">
                            <div className="line-clamp-2" title={rec.title}>
                              {rec.title}
                            </div>
                          </td>

                          <td className="px-3 py-3 align-top space-y-0.5 text-[11px] text-slate-700">
                            <div className="font-medium text-slate-800 truncate" title={metrajeDisplay}>
                              {metrajeDisplay}
                            </div>
                            <div className="text-slate-600">
                              {rec.metadata?.habitaciones || '—'} Hab · {rec.metadata?.banos || '—'} Bañ · {rec.metadata?.cocheras || '—'} Coch · {rec.metadata?.depositos || '—'} Dep
                            </div>
                            <div className="text-slate-500">
                              Antigüedad: {antigLabel}
                            </div>
                          </td>

                          <td className="px-3 py-3 align-top text-slate-500">
                            {new Date(rec.updatedAt).toLocaleDateString('es-PE', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>

                          <td className="px-3 py-3 align-top text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void navigator.clipboard.writeText(rec.plainText);
                                  setCopiedRowKey(`ad-${rec.id}`);
                                  setTimeout(() => setCopiedRowKey(null), 1500);
                                }}
                                title="Copiar anuncio en 1 clic"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition"
                              >
                                {copiedRowKey === `ad-${rec.id}` ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>Anuncio</span>
                              </button>
                              {rec.whatsappMessage && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void navigator.clipboard.writeText(rec.whatsappMessage!);
                                    setCopiedRowKey(`wa-${rec.id}`);
                                    setTimeout(() => setCopiedRowKey(null), 1500);
                                  }}
                                  title="Copiar WhatsApp en 1 clic"
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 transition"
                                >
                                  {copiedRowKey === `wa-${rec.id}` ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <MessageCircle className="h-3 w-3" />
                                  )}
                                  <span>WA</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLoadRecord(rec);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F3A] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#132f57] transition"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteRecord(rec);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 transition"
                                title="Eliminar registro"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className={activeWindow === 'meta' ? 'block' : 'hidden'}>
          <MetaAdsWindow
            ref={metaAdsRef}
            records={records}
            onSaveToRecord={handleSaveMetaAdsToRecord}
            onStatusChange={setMetaAdsStatus}
          />
        </div>

        <div className={activeWindow === 'whatsapp' ? 'block' : 'hidden'}>
          <WhatsappWindow
            ref={whatsappRef}
            rawInput={rawInput}
            enrichedRawInput={buildEnrichedRawInput()}
            generatedAdTitle={result?.title || ''}
            generatedAdDescription={result?.plainText || ''}
            onRawInputChange={setRawInput}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            onStatusChange={setWhatsappStatus}
            onMessageGenerated={(msg) => {
              if (!activeRecordId) return;
              const existing = records.find((r) => r.id === activeRecordId);
              if (!existing) return;
              const updatedRec: PropertyRecord = {
                ...existing,
                updatedAt: new Date().toISOString(),
                whatsappMessage: msg,
              };
              const nextList = [updatedRec, ...records.filter((r) => r.id !== updatedRec.id)];
              setRecords(nextList);
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextList));
              void fetch('/api/records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedRec),
              }).catch(() => {});
            }}
          />
        </div>

        <div className={activeWindow === 'anuncio' ? 'block' : 'hidden'}>
        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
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
          {/* Left Panel: Property Input */}
          <section className="lg:col-span-5 xl:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                  Material del Inmueble
                </h2>
                {activeRecordId && (
                  <span className="text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                    Editando registro
                  </span>
                )}
              </div>

              {/* Structured Property Data */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ID del anuncio
                  </label>
                  <input
                    type="text"
                    value={adId}
                    onChange={(e) => setAdId(e.target.value)}
                    placeholder="Ej: PROP-1049"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                  {autoMatchedNotice && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-700">
                      {autoMatchedNotice}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tipo de operación
                  </label>
                  <select
                    value={operacion}
                    onChange={(e) => setOperacion(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  >
                    <option value="">Seleccionar...</option>
                    <option value="Venta">Venta</option>
                    <option value="Alquiler">Alquiler</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tipo de inmueble
                  </label>
                  <input
                    type="text"
                    value={tipoInmueble}
                    onChange={(e) => setTipoInmueble(toTitleCase(e.target.value))}
                    onBlur={() => {
                      if (tipoInmueble.trim()) setTipoInmueble(toTitleCase(tipoInmueble.trim()));
                    }}
                    placeholder="Ej: Departamento, Casa, Terreno"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Distrito (Lima, Callao y Provincias)
                  </label>
                  <DistrictAutocomplete
                    value={district}
                    onChange={setDistrict}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Precio ({moneda === 'PEN' ? 'S/' : 'USD'})
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={moneda}
                      onChange={(e) => setMoneda(e.target.value as 'USD' | 'PEN')}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 px-2 py-2 text-xs font-semibold text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                    >
                      <option value="USD">USD</option>
                      <option value="PEN">S/</option>
                    </select>
                    <input
                      type="text"
                      value={precio}
                      onChange={(e) => setPrecio(e.target.value)}
                      placeholder="Ej: 1,650"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Área total (m²)
                  </label>
                  <input
                    type="text"
                    value={areaTotal}
                    onChange={(e) => setAreaTotal(e.target.value)}
                    placeholder="Ej: 180"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Área techada (m²)
                  </label>
                  <input
                    type="text"
                    value={areaTechada}
                    onChange={(e) => setAreaTechada(e.target.value)}
                    placeholder="Ej: 145"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Área libre (m²)
                  </label>
                  <input
                    type="text"
                    value={areaLibre}
                    onChange={(e) => setAreaLibre(e.target.value)}
                    placeholder="Ej: 35"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Año construcción
                  </label>
                  <input
                    type="text"
                    value={antiguedad}
                    onChange={(e) => setAntiguedad(toTitleCase(e.target.value))}
                    onBlur={() => {
                      if (antiguedad.trim()) setAntiguedad(toTitleCase(antiguedad.trim()));
                    }}
                    placeholder="Ej: 2018"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                  {antiguedad.trim() && calculateAntiguedad(antiguedad).years !== null && (
                    <p className="mt-1 text-[10px] font-medium text-blue-700">
                      {calculateAntiguedad(antiguedad).label}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Habitaciones
                  </label>
                  <input
                    type="text"
                    value={habitaciones}
                    onChange={(e) => setHabitaciones(e.target.value)}
                    placeholder="Ej: 3"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Baños
                  </label>
                  <input
                    type="text"
                    value={banos}
                    onChange={(e) => setBanos(e.target.value)}
                    placeholder="Ej: 2.5"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Cocheras
                  </label>
                  <input
                    type="text"
                    value={cocheras}
                    onChange={(e) => setCocheras(e.target.value)}
                    placeholder="Ej: 2"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Depósitos
                  </label>
                  <input
                    type="text"
                    value={depositos}
                    onChange={(e) => setDepositos(e.target.value)}
                    placeholder="Ej: 1"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Level 2: Collapsible Building & Conditions Details */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowBuildingDetails((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#0B1F3A]"
                >
                  <span>
                    Detalles del edificio y condiciones{' '}
                    <span className="font-normal text-slate-500">
                      (
                      {
                        [
                          piso,
                          ascensores,
                          cuartoBanoServicio,
                          mascotas,
                          tieneAreasComunes,
                          estadoAmoblado,
                        ].filter(Boolean).length
                      }{' '}
                      completados)
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold text-blue-700">
                    {showBuildingDetails ? 'Ocultar' : 'Mostrar'}
                  </span>
                </button>

                {showBuildingDetails && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Piso
                        </label>
                        <input
                          type="text"
                          value={piso}
                          onChange={(e) => setPiso(e.target.value)}
                          placeholder="Ej: 5"
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Ascensores
                        </label>
                        <input
                          type="text"
                          value={ascensores}
                          onChange={(e) => setAscensores(e.target.value)}
                          placeholder="Ej: 2"
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Cuarto y baño de servicio
                        </label>
                        <select
                          value={cuartoBanoServicio}
                          onChange={(e) => setCuartoBanoServicio(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                        >
                          <option value="">No especificado</option>
                          <option value="Sí">Sí</option>
                          <option value="No">No</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          ¿Se aceptan mascotas?
                        </label>
                        <select
                          value={mascotas}
                          onChange={(e) => setMascotas(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                        >
                          <option value="">No especificado</option>
                          <option value="Sí">Sí</option>
                          <option value="No">No</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          ¿Tiene áreas comunes?
                        </label>
                        <select
                          value={tieneAreasComunes}
                          onChange={(e) => setTieneAreasComunes(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                        >
                          <option value="">No especificado</option>
                          <option value="Sí">Sí</option>
                          <option value="No">No</option>
                        </select>
                      </div>
                    </div>

                    {tieneAreasComunes === 'Sí' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Especificar áreas comunes
                        </label>
                        <input
                          type="text"
                          value={areasComunesDetalle}
                          onChange={(e) => setAreasComunesDetalle(e.target.value)}
                          placeholder="Ej: Piscina, gimnasio, zona de parrillas, sum..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Amoblado
                        </label>
                        <select
                          value={estadoAmoblado}
                          onChange={(e) => setEstadoAmoblado(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                        >
                          <option value="">No especificado</option>
                          <option value="Amoblado">Amoblado</option>
                          <option value="Semi-amoblado">Semi-amoblado</option>
                          <option value="Sin amoblar">Sin amoblar</option>
                        </select>
                      </div>

                      {estadoAmoblado && estadoAmoblado !== 'Sin amoblar' && (
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            ¿Qué contiene el amoblado?
                          </label>
                          <input
                            type="text"
                            value={amobladoDetalle}
                            onChange={(e) => setAmobladoDetalle(e.target.value)}
                            placeholder="Ej: Juego de sala, comedor, camas, línea blanca..."
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>Dirección del inmueble (sincronizada con CRM Cartera; excluida del anuncio)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={exactAddress}
                    onChange={(e) => setExactAddress(toTitleCase(e.target.value))}
                    onBlur={() => {
                      if (exactAddress.trim()) setExactAddress(toTitleCase(exactAddress.trim()));
                    }}
                    placeholder="Ej: Av. Pardo Y Aliaga 640"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]/10 transition"
                  />
                </div>

                {nearbyError && (
                  <p className="text-[11px] text-amber-700">{nearbyError}</p>
                )}

                {nearbyPlaces.length > 0 && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 space-y-2">
                    {nearbyDisplayName && (
                      <p className="text-[10px] text-slate-600 line-clamp-2">
                        <strong className="text-slate-700">Ubicación verificada:</strong>{' '}
                        {nearbyDisplayName}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-blue-900">
                        Marca los lugares a incluir en el anuncio ({selectedNearbyKeys.length}/{nearbyPlaces.length}):
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedNearbyKeys(
                            selectedNearbyKeys.length === nearbyPlaces.length
                              ? []
                              : nearbyPlaces.map((p) => `${p.category}:${p.name}`)
                          )
                        }
                        className="text-[10px] font-semibold text-blue-700 hover:underline"
                      >
                        {selectedNearbyKeys.length === nearbyPlaces.length
                          ? 'Desmarcar todos'
                          : 'Marcar todos'}
                      </button>
                    </div>
                    <div className="max-h-44 overflow-y-auto space-y-1.5 text-[11px] text-slate-700">
                      {nearbyPlaces.map((p) => {
                        const key = `${p.category}:${p.name}`;
                        const isChecked = selectedNearbyKeys.includes(key);
                        return (
                          <label
                            key={key}
                            className="flex items-center justify-between gap-2 cursor-pointer rounded-lg px-1.5 py-1 hover:bg-blue-100/50"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  setSelectedNearbyKeys((prev) =>
                                    e.target.checked
                                      ? [...prev, key]
                                      : prev.filter((k) => k !== key)
                                  );
                                }}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0B1F3A] focus:ring-[#0B1F3A]"
                              />
                              <span className="truncate">
                                <strong className="text-slate-800">{p.category}:</strong>{' '}
                                {p.name}
                              </span>
                            </span>
                            <span className="shrink-0 font-medium text-blue-700">
                              {p.distanceMeters} m
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Propietario (opcional · ayuda a detectar el ID en Suite)
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(toTitleCase(e.target.value))}
                  onBlur={() => {
                    if (ownerName.trim()) setOwnerName(toTitleCase(ownerName.trim()));
                  }}
                  placeholder="Ej: Juan Pérez"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Ficha técnica, características, borrador o notas del inmueble
                </label>
                <textarea
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  rows={7}
                  placeholder="Ej: Departamento en venta, 3 dormitorios, 2 baños completos y baño de servicio, 2 cocheras lineales, piso 8, vista externa, antigüedad 6 años, cocina equipada..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]/10 transition"
                />
              </div>

              {/* Options */}
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={esConstructora}
                    onChange={(e) => setEsConstructora(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0B1F3A] focus:ring-[#0B1F3A]"
                  />
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <HardHat className="h-3.5 w-3.5 text-amber-600" />
                    Anuncio dirigido a constructoras / desarrolladores
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={omitirCertificadoVencido}
                    onChange={(e) => setOmitirCertificadoVencido(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0B1F3A] focus:ring-[#0B1F3A]"
                  />
                  <span className="text-xs font-medium text-slate-700">
                    Omitir mención a certificado de parámetros vencido
                  </span>
                </label>
              </div>

              {/* Attachments */}
              <div className="pt-1">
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
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-100/70 transition"
                >
                  <Paperclip className="h-4 w-4 text-slate-400" />
                  <span>Adjuntar PDF, Word (.docx), estudio de cabida o imágenes</span>
                </button>

                {attachments.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {attachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <FileText className="h-3.5 w-3.5 text-slate-500" />
                        <span className="max-w-[160px] truncate">{att.name}</span>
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

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleGenerateBoth()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#DC1C2E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#b91525] disabled:opacity-60 transition shadow-sm"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generando Paquete Completo...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generar Paquete Completo (Anuncio + WhatsApp + Meta)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleGenerate(false)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60 transition"
                >
                  <span>Solo redactar Anuncio</span>
                </button>
              </div>
            </div>
          </section>

          {/* Right Panel: Output / Q&A */}
          <section className="lg:col-span-7 xl:col-span-7 space-y-4">
            {!result && !isGenerating && (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
                  <FileText className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-800">
                  Listo para redactar tu anuncio inmobiliario
                </h3>
                <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
                  Ingresa los datos o adjunta fichas y estudios. El sistema validará la
                  información obligatoria, investigará referencias si indicas dirección y
                  generará el anuncio en Word (.docx) y PDF justificado.
                </p>
              </div>
            )}

            {result?.status === 'needs_info' && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-sm space-y-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-amber-900">
                      Datos indispensables antes de redactar
                    </h3>
                    {result.clarificationNote && (
                      <p className="mt-1 text-xs text-amber-800">
                        {result.clarificationNote}
                      </p>
                    )}
                  </div>
                </div>

                <ul className="list-disc pl-5 space-y-1.5 text-sm text-amber-950">
                  {(result.questions || []).map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>

                <div className="space-y-2.5 pt-2">
                  <textarea
                    value={clarifications}
                    onChange={(e) => setClarifications(e.target.value)}
                    rows={4}
                    placeholder="Responde aquí todas las preguntas juntas..."
                    className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0B1F3A] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isGenerating || !clarifications.trim()}
                    onClick={() => void handleGenerate(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132f57] disabled:opacity-50 transition"
                  >
                    {isGenerating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>Enviar respuestas y redactar</span>
                  </button>
                </div>
              </div>
            )}

            {result?.status === 'ready' && result.title && result.sections && (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                  {/* Action Toolbar */}
                  <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copiar Anuncio</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveWindow('whatsapp');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Respuesta Rápida WhatsApp</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          syncCurrentPropertyToMetaAds();
                          setActiveWindow('meta');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 transition"
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        <span>Lanzar en Meta ADS</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingAd((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          isEditingAd
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{isEditingAd ? 'Ver vista previa' : 'Editar texto'}</span>
                      </button>

                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                        {isSaving || isSyncingCrm ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0B1F3A]" />
                        ) : (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        <span>
                          {isSaving || isSyncingCrm ? 'Guardando y sincronizando...' : 'Guardado automático'}
                        </span>
                      </span>
                    </div>
                  </div>

                  {saveMessage && (
                    <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2 text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5" />
                      <span>{saveMessage}</span>
                    </div>
                  )}

                  {/* Ad Document Preview / In-Place Editor */}
                  {isEditingAd ? (
                    <div className="p-6 sm:p-8 space-y-5 bg-amber-50/20">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Título del anuncio
                        </label>
                        <input
                          type="text"
                          value={result.title}
                          onChange={(e) => {
                            const newTitle = e.target.value;
                            setResult((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    title: newTitle,
                                    plainText: rebuildPlainText(
                                      newTitle,
                                      prev.sections || []
                                    ),
                                  }
                                : prev
                            );
                          }}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none"
                        />
                      </div>

                      {result.sections.map((section, idx) => (
                        <div key={idx} className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-800">
                            {section.heading}{' '}
                            <span className="font-normal text-slate-500">
                              ({section.type === 'bullets' ? 'una viñeta por línea' : 'un párrafo por línea'})
                            </span>
                          </label>
                          <textarea
                            rows={section.type === 'bullets' ? Math.max(4, section.content.length) : 4}
                            value={section.content.join('\n')}
                            onChange={(e) => {
                              const lines = e.target.value.split('\n');
                              setResult((prev) => {
                                if (!prev || !prev.sections) return prev;
                                const updatedSections = prev.sections.map((s, sIdx) =>
                                  sIdx === idx ? { ...s, content: lines } : s
                                );
                                return {
                                  ...prev,
                                  sections: updatedSections,
                                  plainText: rebuildPlainText(
                                    prev.title || '',
                                    updatedSections
                                  ),
                                };
                              });
                            }}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-[#0B1F3A] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 sm:p-8 space-y-5 text-slate-800">
                      <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0B1F3A] leading-snug">
                        {result.title}
                      </h2>

                      {result.sections.map((section, idx) => (
                        <div key={idx} className="space-y-2">
                          <h3 className="text-sm font-bold text-slate-900 tracking-wide">
                            {section.heading}
                          </h3>

                          {section.type === 'bullets' ? (
                            <ul className="list-disc pl-5 space-y-1 text-sm leading-relaxed text-slate-700">
                              {section.content.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          ) : (
                            <div className="space-y-2.5">
                              {section.content.map((para, i) => (
                                <p
                                  key={i}
                                  className="text-sm leading-relaxed text-slate-700 text-justify"
                                >
                                  {para}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sources (Strictly outside the ad and .docx) */}
                {result.sources && result.sources.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Fuentes y referencias verificadas (fuera del anuncio)
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {result.sources.map((src, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-slate-400">•</span>
                          <div>
                            <span className="font-medium text-slate-800">{src.title}</span>
                            {src.note && <span className="text-slate-500"> — {src.note}</span>}
                            {src.url && (
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noreferrer"
                                className="ml-1.5 inline-flex items-center gap-0.5 text-blue-600 hover:underline"
                              >
                                <span>Ver</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
        </div>
      </main>

      <RecordDetailModal
        record={viewingRecord}
        onClose={() => setViewingRecord(null)}
        onEdit={handleLoadRecord}
        onLaunchMetaAds={(rec) => {
          handleLoadRecord(rec);
          setTimeout(() => {
            syncCurrentPropertyToMetaAds();
            setActiveWindow('meta');
          }, 0);
        }}
      />

      {/* Saved Records Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Registros Guardados
                </h3>
                <p className="text-xs text-slate-500">
                  {storageInfo.mode === 'firestore' || storageInfo.mode === 'github'
                    ? `Sincronizados en ${storageInfo.repo}`
                    : 'Almacenamiento local'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por distrito, tipo o título..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
              {(
                [
                  { id: 'all', label: `Todos (${crmStatusCounts.all})`, activeCls: 'bg-[#0B1F3A] text-white', idleCls: 'bg-slate-100 text-slate-700 hover:bg-slate-200' },
                  { id: 'alta', label: `Activos (${crmStatusCounts.alta})`, activeCls: 'bg-emerald-600 text-white', idleCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' },
                  { id: 'prospecto', label: `Prospectos (${crmStatusCounts.prospecto})`, activeCls: 'bg-amber-600 text-white', idleCls: 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100' },
                  { id: 'baja', label: `Bajas (${crmStatusCounts.baja})`, activeCls: 'bg-red-600 text-white', idleCls: 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCrmStatusFilter(tab.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    crmStatusFilter === tab.id ? tab.activeCls : tab.idleCls
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `Todos (${records.length})` },
                  { id: 'meta', label: 'En campaña Meta' },
                  { id: 'no_meta', label: 'Sin campaña Meta' },
                  { id: 'suite', label: 'Vinculados Suite' },
                  { id: 'venta', label: 'Venta' },
                  { id: 'alquiler', label: 'Alquiler' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistorialFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    historialFilter === f.id
                      ? 'bg-[#0B1F3A] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {isLoadingRecords ? (
                <div className="flex items-center justify-center py-12 text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : filteredRecords.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-10">
                  No hay registros guardados todavía.
                </p>
              ) : (
                filteredRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className={`rounded-xl border p-3.5 transition ${
                      activeRecordId === rec.id
                        ? 'border-[#0B1F3A] bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleLoadRecord(rec)}
                        className="text-left flex-1"
                      >
                        <p className="text-xs font-bold text-slate-900 line-clamp-2">
                          {rec.title}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          {rec.metadata?.distrito && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5">
                              {rec.metadata.distrito}
                            </span>
                          )}
                          {rec.metadata?.operacion && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5">
                              {rec.metadata.operacion}
                            </span>
                          )}
                          <span>
                            {new Date(rec.updatedAt).toLocaleDateString('es-PE', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteRecord(rec)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                        title="Eliminar registro"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
