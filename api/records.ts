import type { VercelRequest, VercelResponse } from '@vercel/node';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
} from 'firebase/firestore';
import { requireAuth } from './_auth.js';

interface StoredRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  sections: Array<{ heading: string; type: string; content: string[] }>;
  plainText: string;
  sources: Array<{ title: string; url?: string; note?: string }>;
  metadata: Record<string, unknown>;
  rawInput: string;
  exactAddress?: string;
  esConstructora: boolean;
  omitirCertificadoVencido: boolean;
  repoPath?: string;
  sha?: string;
  [key: string]: unknown;
}

const firebaseConfig = {
  apiKey: 'AIzaSyB20NyrK49dUadQbZgb-okA2y3hTcfTtE4',
  authDomain: 'checklist-cierre-app.firebaseapp.com',
  projectId: 'checklist-cierre-app',
  storageBucket: 'checklist-cierre-app.firebasestorage.app',
  messagingSenderId: '819688899021',
  appId: '1:819688899021:web:572bf074dd8c9634a84484',
};

const CRM_DB_ID =
  process.env.CRM_FIRESTORE_DB_ID || 'ai-studio-4f6020a5-9774-48c5-877e-1bc089e0e5ec';

const COLLECTION_NAME = 'descripcion_records';
const MIGRATION_DOC_ID = '_migration_v1';
const RECORDS_DIR = 'registros';

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://ktbaouswgagiqvmyksqp.supabase.co';
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'sb_publishable_OOD1vNDllwUqb7kfmKnnhQ_AVFaRihc';

function supaHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...(extra || {}),
  };
}

function getDb() {
  const fbApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getFirestore(fbApp, CRM_DB_ID);
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function migrateFromGitHubIfNeeded(db: ReturnType<typeof getDb>): Promise<void> {
  const markerRef = doc(db, COLLECTION_NAME, MIGRATION_DOC_ID);
  const markerSnap = await getDoc(markerRef);
  if (markerSnap.exists()) return;

  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER || 'osruce-bot';
  const repo = process.env.GITHUB_REPO || 'Descripcion-del-Inmueble';
  const branch = process.env.GITHUB_BRANCH || 'main';

  let migratedCount = 0;
  if (token) {
    try {
      const listRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/${RECORDS_DIR}?ref=${branch}`,
        {
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
        }
      );

      if (listRes.ok) {
        const items = (await listRes.json()) as Array<{
          name: string;
          path: string;
          type: string;
        }>;
        const jsonItems = items.filter((i) => i.type === 'file' && i.name.endsWith('.json'));

        await Promise.all(
          jsonItems.map(async (item) => {
            try {
              const fileRes = await fetch(
                `https://api.github.com/repos/${owner}/${repo}/contents/${item.path}?ref=${branch}`,
                {
                  cache: 'no-store',
                  headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/vnd.github+json',
                    'X-GitHub-Api-Version': '2022-11-28',
                  },
                }
              );
              if (!fileRes.ok) return;
              const fileData = (await fileRes.json()) as { content: string };
              const decoded = Buffer.from(fileData.content, 'base64').toString('utf-8');
              const parsed = JSON.parse(decoded) as StoredRecord;
              if (!parsed || !parsed.id) return;

              const clean = stripUndefined({
                ...parsed,
                repoPath: parsed.id,
              });
              delete clean.sha;

              await setDoc(doc(db, COLLECTION_NAME, parsed.id), clean, { merge: true });
              migratedCount += 1;
            } catch {
              // skip malformed record
            }
          })
        );
      }
    } catch {
      // GitHub unavailable; continue with Firestore
    }
  }

  await setDoc(markerRef, {
    migratedAt: new Date().toISOString(),
    source: 'github',
    migratedCount,
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req)) {
    return res.status(401).json({ error: 'No autorizado. Inicia sesión para continuar.' });
  }

  if (req.method === 'GET') {
    try {
      let records: StoredRecord[] = [];
      const supaRes = await fetch(`${SUPABASE_URL}/rest/v1/descripcion_records?select=id,payload`, {
        headers: supaHeaders(),
      });
      if (supaRes.ok) {
        const rows = (await supaRes.json()) as Array<{ id: string; payload: StoredRecord }>;
        if (Array.isArray(rows) && rows.length > 0) {
          records = rows.map((r) => ({ ...(r.payload || {}), id: r.payload?.id || r.id, repoPath: r.id }));
        }
      }

      if (records.length === 0) {
        const db = getDb();
        await migrateFromGitHubIfNeeded(db);
        const snap = await getDocs(collection(db, COLLECTION_NAME));
        for (const d of snap.docs) {
          if (d.id === MIGRATION_DOC_ID) continue;
          const data = d.data() as StoredRecord;
          records.push({ ...data, id: data.id || d.id, repoPath: d.id });
        }
        if (records.length > 0) {
          const seedRows = records.map((r) => ({
            id: r.id,
            property_id: String((r as any).suitePropertyId || (r as any).crmPropertyId || ''),
            system_id: String((r as any).adId || (r as any).systemId || ''),
            title: String(r.title || ''),
            status: String((r as any).status || 'alta').toLowerCase(),
            payload: r,
            updated_at: new Date().toISOString(),
          }));
          void fetch(`${SUPABASE_URL}/rest/v1/descripcion_records?on_conflict=id`, {
            method: 'POST',
            headers: supaHeaders({ Prefer: 'resolution=merge-duplicates' }),
            body: JSON.stringify(seedRows),
          }).catch(() => {});
        }
      }

      records.sort((a, b) =>
        String(b.updatedAt || b.createdAt || '').localeCompare(
          String(a.updatedAt || a.createdAt || '')
        )
      );

      return res.status(200).json({
        records,
        storage: {
          mode: 'supabase',
          repo: 'Supabase · Suite RE/MAX',
          configured: true,
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error leyendo registros desde Supabase.';
      return res.status(500).json({ error: message });
    }
  }

  if (req.method === 'POST') {
    const record = req.body as StoredRecord;
    if (!record || !record.id || !record.title) {
      return res.status(400).json({ error: 'Registro inválido.' });
    }

    try {
      const cleanRecord = stripUndefined({
        ...record,
        repoPath: record.id,
      });
      delete cleanRecord.sha;

      const upRes = await fetch(`${SUPABASE_URL}/rest/v1/descripcion_records?on_conflict=id`, {
        method: 'POST',
        headers: supaHeaders({ Prefer: 'resolution=merge-duplicates' }),
        body: JSON.stringify([
          {
            id: record.id,
            property_id: String((record as any).suitePropertyId || (record as any).crmPropertyId || ''),
            system_id: String((record as any).adId || (record as any).systemId || ''),
            title: String(record.title || ''),
            status: String((record as any).status || 'alta').toLowerCase(),
            payload: cleanRecord,
            updated_at: new Date().toISOString(),
          },
        ]),
      });
      if (!upRes.ok) {
        throw new Error(`Supabase error (${upRes.status}): ${await upRes.text()}`);
      }

      return res.status(200).json({
        record: cleanRecord,
        mode: 'supabase',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error guardando registro en Supabase.';
      return res.status(500).json({ error: message });
    }
  }

  if (req.method === 'DELETE') {
    const { id, repoPath } = req.body as { id?: string; repoPath?: string };
    const targetId = id || repoPath;
    if (!targetId) {
      return res.status(400).json({ error: 'Falta id del registro.' });
    }

    try {
      const delRes = await fetch(
        `${SUPABASE_URL}/rest/v1/descripcion_records?id=eq.${encodeURIComponent(targetId)}`,
        { method: 'DELETE', headers: supaHeaders() }
      );
      if (!delRes.ok) {
        throw new Error(`Supabase delete error (${delRes.status}): ${await delRes.text()}`);
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error eliminando registro en Supabase.';
      return res.status(500).json({ error: message });
    }
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
