export type SectionType = 'paragraphs' | 'bullets';

export interface AdSection {
  heading: string;
  type: SectionType;
  content: string[];
}

export interface AdSource {
  title: string;
  url?: string;
  note?: string;
}

export interface PropertyMetadata {
  operacion?: string;
  tipoInmueble?: string;
  distrito?: string;
  areaTotal?: string;
  habitaciones?: string;
  banos?: string;
  cocheras?: string;
  depositos?: string;
  esConstructora?: boolean;
}

export interface GeneratedAdResponse {
  status: 'needs_info' | 'ready';
  questions?: string[];
  clarificationNote?: string;
  title?: string;
  sections?: AdSection[];
  plainText?: string;
  sources?: AdSource[];
  metadata?: PropertyMetadata;
}

export interface AttachmentFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64Data?: string;
  extractedText?: string;
}

export interface PropertyRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  sections: AdSection[];
  plainText: string;
  sources: AdSource[];
  metadata: PropertyMetadata;
  rawInput: string;
  exactAddress?: string;
  district?: string;
  areaTotal?: string;
  areaTechada?: string;
  areaLibre?: string;
  antiguedad?: string;
  anioConstruccion?: string;
  operacion?: string;
  tipoInmueble?: string;
  moneda?: 'USD' | 'PEN';
  precio?: string;
  habitaciones?: string;
  banos?: string;
  cocheras?: string;
  depositos?: string;
  tieneAreasComunes?: string;
  areasComunesDetalle?: string;
  ascensores?: string;
  estadoAmoblado?: string;
  amobladoDetalle?: string;
  cuartoBanoServicio?: string;
  piso?: string;
  mascotas?: string;
  adId?: string;
  ownerName?: string;
  whatsappMessage?: string;
  suiteLinked?: boolean;
  suitePropertyId?: string;
  crmStatus?: 'alta' | 'prospecto' | 'baja' | string;
  metaAds?: {
    tone: string;
    useEmojis: boolean;
    primaryTexts: string[];
    headlines: string[];
    descriptions: string[];
    recommendedCTA: string;
    updatedAt: string;
  };
  esConstructora: boolean;
  omitirCertificadoVencido: boolean;
  repoPath?: string;
  sha?: string;
}

export interface NearbyPlace {
  name: string;
  category: string;
  distanceMeters: number;
}

export interface StorageInfo {
  mode: 'firestore' | 'github' | 'local';
  repo?: string;
  branch?: string;
  configured: boolean;
}

export interface CrmProperty {
  id: string;
  systemId: string;
  title: string;
  ownerName: string;
  operationType: string;
  propertyType: string;
  currency: 'USD' | 'PEN';
  price: number;
  address: string;
  district: string;
  province: string;
  beds: number;
  baths: number;
  sqft: number;
  parkingSpots: number;
  deposits: number;
  anioConstruccion?: string;
  status: string;
  notes: string;
  adTitle?: string;
  adPlainText?: string;
  adSections?: AdSection[];
  whatsappMessage?: string;
  listingUrl?: string;
  videoUrl?: string;
  adUpdatedAt?: string;
  mapsIntelligence?: {
    summary?: string;
    walkScore?: number;
    transitScore?: number;
    nearbyAmenities?: Array<{
      name: string;
      type: string;
      distance: string;
      rating?: string;
    }>;
    marketInsights?: {
      medianPricePerSqFt?: string;
      avgDaysOnMarket?: string;
      yearOverYearGrowth?: string;
      trend?: string;
    };
  };
}
