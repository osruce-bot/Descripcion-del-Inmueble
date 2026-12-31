import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth.js';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
} from 'firebase/firestore';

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

function getCrmDb() {
  const fbApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getFirestore(fbApp, CRM_DB_ID);
}

function normalize(val: unknown): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function isEmpty(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (typeof val === 'number') return isNaN(val) || val === 0;
  return false;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req)) {
    return res.status(401).json({ error: 'No autorizado. Inicia sesión para continuar.' });
  }

  const fetchSupaProps = async (): Promise<Array<{ id: string; data: Record<string, unknown> }>> => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/crm_properties?select=id,payload`, {
      headers: supaHeaders(),
    });
    if (r.ok) {
      const rows = (await r.json()) as Array<{ id: string; payload: Record<string, unknown> }>;
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.map((row) => ({ id: row.id, data: row.payload || {} }));
      }
    }
    const db = getCrmDb();
    const snap = await getDocs(collection(db, 'properties'));
    return snap.docs.map((d) => ({ id: d.id, data: (d.data() || {}) as Record<string, unknown> }));
  };

  if (req.method === 'GET') {
    try {
      const allProps = await fetchSupaProps();
      const properties = allProps.map(({ id, data: p }) => {
        const ownerIdentity = (p.ownerIdentity || {}) as Record<string, unknown>;
        const resolvedOwner =
          String(
            p.ownerName ||
              ownerIdentity.naturalName ||
              ownerIdentity.razonSocial ||
              p.contactName ||
              ''
          );
        return {
          id,
          systemId: String(p.systemId || ''),
          title: String(p.title || ''),
          ownerName: resolvedOwner,
          operationType: String(p.operationType || 'venta'),
          propertyType: String(p.propertyType || 'Departamento'),
          currency: p.currency === 'PEN' ? 'PEN' : 'USD',
          price: Number(p.price) || 0,
          address: String(p.address || ''),
          district: String(p.district || ''),
          province: String(p.province || ''),
          beds: Number(p.beds) || 0,
          baths: Number(p.baths) || 0,
          sqft: Number(p.sqft) || 0,
          parkingSpots: Number(p.parkingSpots) || 0,
          deposits: Number(p.deposits) || 0,
          anioConstruccion: p.anioConstruccion ? String(p.anioConstruccion) : undefined,
          status: String(p.status || 'alta'),
          notes: String(p.notes || ''),
          adTitle: p.adTitle ? String(p.adTitle) : undefined,
          adPlainText: p.adPlainText ? String(p.adPlainText) : undefined,
          adSections: Array.isArray(p.adSections) ? p.adSections : undefined,
          whatsappMessage: p.whatsappMessage ? String(p.whatsappMessage) : undefined,
          listingUrl: p.listingUrl ? String(p.listingUrl) : undefined,
          videoUrl: p.videoUrl ? String(p.videoUrl) : undefined,
          adUpdatedAt: p.adUpdatedAt ? String(p.adUpdatedAt) : undefined,
          mapsIntelligence: p.mapsIntelligence || undefined,
        };
      });

      properties.sort((a, b) =>
        String(b.systemId || b.title).localeCompare(String(a.systemId || a.title), undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );

      return res.status(200).json({ properties });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error leyendo propiedades de Suite / CRM.';
      return res.status(500).json({ error: message });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = req.body as {
        propertyId?: string;
        systemId?: string;
        createIfMissing?: boolean;
        newProperty?: {
          title?: string;
          operationType?: string;
          propertyType?: string;
          district?: string;
          address?: string;
          ownerName?: string;
          price?: number;
          currency?: 'USD' | 'PEN';
          sqft?: number;
          beds?: number;
          baths?: number;
          parkingSpots?: number;
          deposits?: number;
        };
        adTitle?: string;
        adPlainText?: string;
        adSections?: Array<{ heading: string; type: string; content: string[] }>;
        whatsappMessage?: string;
        listingUrl?: string;
        videoUrl?: string;
        anioConstruccion?: string;
      };

      const now = new Date().toISOString();

      let targetId = body.propertyId;
      let existingData: Record<string, unknown> | null = null;

      if (targetId) {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/crm_properties?id=eq.${encodeURIComponent(targetId)}&select=id,payload`,
          { headers: supaHeaders() }
        );
        if (r.ok) {
          const rows = (await r.json()) as Array<{ id: string; payload: Record<string, unknown> }>;
          if (Array.isArray(rows) && rows.length > 0) {
            existingData = rows[0].payload || {};
          }
        }
      } else {
        // Search existing CRM properties in Supabase to avoid duplicates
        const allProps = await fetchSupaProps();
        const reqSysId = normalize(body.systemId);
        const reqAddr = normalize(body.newProperty?.address);
        const reqDist = normalize(body.newProperty?.district);
        const reqOwner = normalize(body.newProperty?.ownerName);

        for (const d of allProps) {
          const p = d.data;
          const pSysId = normalize(p.systemId);
          const pAddr = normalize(p.address);
          const pDist = normalize(p.district);
          const pOwner = normalize(p.ownerName);

          const sysMatch = reqSysId && pSysId && reqSysId === pSysId;
          const addrMatch =
            reqAddr.length >= 5 &&
            pAddr.length >= 5 &&
            (pAddr.includes(reqAddr) || reqAddr.includes(pAddr)) &&
            (!reqDist || !pDist || pDist === reqDist);
          const ownerMatch =
            reqOwner.length >= 4 &&
            pOwner.length >= 4 &&
            (pOwner.includes(reqOwner) || reqOwner.includes(pOwner)) &&
            (!reqDist || !pDist || pDist === reqDist);

          if (sysMatch || addrMatch || ownerMatch) {
            targetId = d.id;
            existingData = p;
            break;
          }
        }
      }

      if (targetId && existingData) {
        // Complete ONLY missing fields in Suite / CRM + save generated ad/WhatsApp outputs
        const updatePayload: Record<string, unknown> = {
          adUpdatedAt: now,
          updatedAt: now,
        };

        const fillIfEmpty = (key: string, candidate: unknown) => {
          if (isEmpty(existingData![key]) && !isEmpty(candidate)) {
            updatePayload[key] = candidate;
          }
        };

        if (body.newProperty) {
          fillIfEmpty('district', body.newProperty.district);
          fillIfEmpty('address', body.newProperty.address);
          fillIfEmpty('operationType', body.newProperty.operationType);
          fillIfEmpty('propertyType', body.newProperty.propertyType);
          fillIfEmpty('ownerName', body.newProperty.ownerName);
          fillIfEmpty('contactName', body.newProperty.ownerName);
          fillIfEmpty('price', body.newProperty.price);
          fillIfEmpty('currency', body.newProperty.currency);
          fillIfEmpty('sqft', body.newProperty.sqft);
          fillIfEmpty('beds', body.newProperty.beds);
          fillIfEmpty('baths', body.newProperty.baths);
          fillIfEmpty('parkingSpots', body.newProperty.parkingSpots);
          fillIfEmpty('deposits', body.newProperty.deposits);
        }

        fillIfEmpty('systemId', body.systemId);
        fillIfEmpty('anioConstruccion', body.anioConstruccion);
        fillIfEmpty('listingUrl', body.listingUrl);
        fillIfEmpty('videoUrl', body.videoUrl);

        if (body.adTitle !== undefined && isEmpty(existingData.adTitle)) {
          updatePayload.adTitle = body.adTitle;
        } else if (body.adTitle !== undefined) {
          updatePayload.adTitle = body.adTitle;
        }
        if (body.adPlainText !== undefined) updatePayload.adPlainText = body.adPlainText;
        if (body.adSections !== undefined) updatePayload.adSections = body.adSections;
        if (body.whatsappMessage !== undefined)
          updatePayload.whatsappMessage = body.whatsappMessage;

        const merged: Record<string, any> = { ...existingData, ...updatePayload, id: targetId };
        const oi = (merged.ownerIdentity || {}) as Record<string, unknown>;
        const ownerName = String(oi.naturalName || oi.razonSocial || merged.ownerName || merged.contactName || '');
        await fetch(`${SUPABASE_URL}/rest/v1/crm_properties?on_conflict=id`, {
          method: 'POST',
          headers: supaHeaders({ Prefer: 'resolution=merge-duplicates' }),
          body: JSON.stringify([
            {
              id: targetId,
              system_id: String(merged.systemId || ''),
              title: String(merged.title || ''),
              owner_name: ownerName,
              property_type: String(merged.propertyType || ''),
              operation_type: String(merged.operationType || ''),
              status: String(merged.status || 'alta').toLowerCase(),
              district: String(merged.district || ''),
              price: Number(merged.price) || 0,
              currency: merged.currency === 'PEN' ? 'PEN' : 'USD',
              payload: merged,
              updated_at: now,
            },
          ]),
        });
        return res.status(200).json({
          ok: true,
          propertyId: targetId,
          systemId: String(merged.systemId || ''),
          mergedExisting: true,
          adUpdatedAt: now,
          property: {
            id: targetId,
            systemId: String(merged.systemId || ''),
            title: String(merged.title || ''),
            ownerName: String(merged.ownerName || ''),
            operationType: String(merged.operationType || 'venta'),
            propertyType: String(merged.propertyType || 'Departamento'),
            currency: merged.currency === 'PEN' ? 'PEN' : 'USD',
            price: Number(merged.price) || 0,
            address: String(merged.address || ''),
            district: String(merged.district || ''),
            province: String(merged.province || ''),
            beds: Number(merged.beds) || 0,
            baths: Number(merged.baths) || 0,
            sqft: Number(merged.sqft) || 0,
            parkingSpots: Number(merged.parkingSpots) || 0,
            deposits: Number(merged.deposits) || 0,
            anioConstruccion: merged.anioConstruccion ? String(merged.anioConstruccion) : undefined,
            status: String(merged.status || 'alta'),
            notes: String(merged.notes || ''),
          },
        });
      }

      if (body.createIfMissing && body.newProperty?.title) {
        const newId = `prop-${Date.now().toString(36)}`;
        const systemId = body.systemId?.trim() || `PROP-${Math.floor(1000 + Math.random() * 9000)}`;
        const newDoc = {
          id: newId,
          systemId,
          title: body.newProperty.title,
          operationType: body.newProperty.operationType || 'venta',
          propertyType: body.newProperty.propertyType || 'Departamento',
          district: body.newProperty.district || '',
          address: body.newProperty.address || '',
          ownerName: body.newProperty.ownerName || '',
          region: 'Lima',
          price: Number(body.newProperty.price) || 0,
          currency: body.newProperty.currency === 'PEN' ? 'PEN' : 'USD',
          sqft: Number(body.newProperty.sqft) || 0,
          beds: Number(body.newProperty.beds) || 0,
          baths: Number(body.newProperty.baths) || 0,
          parkingSpots: Number(body.newProperty.parkingSpots) || 0,
          deposits: Number(body.newProperty.deposits) || 0,
          status: 'alta',
          imageUrl: '',
          contactName: '',
          contactRole: '',
          contactPhone: '',
          contactEmail: '',
          contactAvatar: '',
          pipeline: [],
          documents: [],
          adTitle: body.adTitle || body.newProperty.title,
          adPlainText: body.adPlainText || '',
          adSections: body.adSections || [],
          whatsappMessage: body.whatsappMessage || '',
          listingUrl: body.listingUrl || '',
          videoUrl: body.videoUrl || '',
          anioConstruccion: body.anioConstruccion || '',
          adUpdatedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        await fetch(`${SUPABASE_URL}/rest/v1/crm_properties?on_conflict=id`, {
          method: 'POST',
          headers: supaHeaders({ Prefer: 'resolution=merge-duplicates' }),
          body: JSON.stringify([
            {
              id: newId,
              system_id: systemId,
              title: String(newDoc.title),
              owner_name: String(newDoc.ownerName),
              property_type: String(newDoc.propertyType),
              operation_type: String(newDoc.operationType),
              status: 'alta',
              district: String(newDoc.district),
              price: Number(newDoc.price) || 0,
              currency: newDoc.currency,
              payload: newDoc,
              updated_at: now,
            },
          ]),
        });
        return res.status(200).json({
          ok: true,
          propertyId: newId,
          systemId,
          mergedExisting: false,
          adUpdatedAt: now,
        });
      }

      return res.status(400).json({ error: 'Falta propertyId o datos de la nueva propiedad.' });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error sincronizando con Suite / CRM.';
      return res.status(500).json({ error: message });
    }
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
