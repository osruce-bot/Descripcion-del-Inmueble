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
  esConstructora: boolean;
  omitirCertificadoVencido: boolean;
  repoPath?: string;
  sha?: string;
}

export interface StorageInfo {
  mode: 'github' | 'local';
  repo?: string;
  branch?: string;
  configured: boolean;
}
