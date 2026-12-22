import type { VercelRequest, VercelResponse } from '@vercel/node';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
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

function getCrmDb() {
  const fbApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getFirestore(fbApp, CRM_DB_ID);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const db = getCrmDb();

  if (req.method === 'GET') {
    try {
      const snap = await getDocs(collection(db, 'properties'));
      const properties = snap.docs.map((d) => {
        const p = (d.data() || {}) as Record<string, unknown>;
        return {
          id: d.id,
          systemId: String(p.systemId || ''),
          title: String(p.title || ''),
          ownerName: String(p.ownerName || ''),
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
        };
      });

      properties.sort((a, b) =>
        String(b.systemId || b.title).localeCompare(String(a.systemId || a.title))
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
        createIfMissing?: boolean;
        newProperty?: {
          title: string;
          operationType?: string;
          propertyType?: string;
          district?: string;
          address?: string;
          price?: number;
          currency?: 'USD' | 'PEN';
          sqft?: number;
          beds?: number;
          baths?: number;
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

      if (body.propertyId) {
        const ref = doc(db, 'properties', body.propertyId);
        const updatePayload: Record<string, unknown> = {
          adUpdatedAt: now,
          updatedAt: now,
        };
        if (body.adTitle !== undefined) updatePayload.adTitle = body.adTitle;
        if (body.adPlainText !== undefined) updatePayload.adPlainText = body.adPlainText;
        if (body.adSections !== undefined) updatePayload.adSections = body.adSections;
        if (body.whatsappMessage !== undefined)
          updatePayload.whatsappMessage = body.whatsappMessage;
        if (body.listingUrl !== undefined) updatePayload.listingUrl = body.listingUrl;
        if (body.videoUrl !== undefined) updatePayload.videoUrl = body.videoUrl;
        if (body.anioConstruccion !== undefined)
          updatePayload.anioConstruccion = body.anioConstruccion;

        await setDoc(ref, updatePayload, { merge: true });
        return res.status(200).json({ ok: true, propertyId: body.propertyId, adUpdatedAt: now });
      }

      if (body.createIfMissing && body.newProperty?.title) {
        const newId = `prop-${Date.now().toString(36)}`;
        const systemId = `PROP-${Math.floor(1000 + Math.random() * 9000)}`;
        const ref = doc(db, 'properties', newId);
        const newDoc = {
          id: newId,
          systemId,
          title: body.newProperty.title,
          operationType: body.newProperty.operationType || 'venta',
          propertyType: body.newProperty.propertyType || 'Departamento',
          district: body.newProperty.district || '',
          address: body.newProperty.address || '',
          region: 'Lima',
          price: Number(body.newProperty.price) || 0,
          currency: body.newProperty.currency === 'PEN' ? 'PEN' : 'USD',
          sqft: Number(body.newProperty.sqft) || 0,
          beds: Number(body.newProperty.beds) || 0,
          baths: Number(body.newProperty.baths) || 0,
          ownerName: '',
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
        await setDoc(ref, newDoc);
        return res.status(200).json({ ok: true, propertyId: newId, systemId, adUpdatedAt: now });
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
