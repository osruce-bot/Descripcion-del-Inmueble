import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI, Type } from '@google/genai';
import { requireAuth } from './_auth.js';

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

function isPrivateOrInvalidUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'La URL debe usar protocolo http:// o https://.';
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return 'No se permiten direcciones privadas o internas.';
    }
    return null;
  } catch {
    return 'La URL ingresada no es válida.';
  }
}

async function fetchListingText(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'es-PE,es;q=0.9',
      },
    });
    if (!res.ok) {
      throw new Error(`El portal devolvió estado ${res.status}.`);
    }
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const metaDescMatch = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i
    );
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (text.length < 80) {
      throw new Error('No se pudo extraer contenido suficiente del enlace.');
    }

    return [
      titleMatch ? `TÍTULO PÁGINA: ${titleMatch[1].trim()}` : '',
      metaDescMatch ? `META DESCRIPCIÓN: ${metaDescMatch[1].trim()}` : '',
      `CONTENIDO: ${text.slice(0, 12000)}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  } finally {
    clearTimeout(timer);
  }
}

function buildSummaryText(summary: Partial<MetaPropertySummary>, rawDescription: string): string {
  const lines = [
    summary.codigo ? `Código: ${summary.codigo}` : null,
    summary.tipoInmueble ? `Tipo de inmueble: ${summary.tipoInmueble}` : null,
    summary.operacion ? `Operación: ${summary.operacion}` : null,
    summary.distritoUbicacion ? `Distrito y ubicación: ${summary.distritoUbicacion}` : null,
    summary.precioMoneda ? `Precio y moneda: ${summary.precioMoneda}` : null,
    summary.areas ? `Áreas (terreno / construida / techada): ${summary.areas}` : null,
    summary.dormitorios ? `Dormitorios: ${summary.dormitorios}` : null,
    summary.banos ? `Baños: ${summary.banos}` : null,
    summary.estacionamientos ? `Estacionamientos: ${summary.estacionamientos}` : null,
    summary.antiguedad ? `Antigüedad: ${summary.antiguedad}` : null,
    summary.mantenimiento ? `Mantenimiento: ${summary.mantenimiento}` : null,
    summary.equipamiento ? `Características y equipamiento: ${summary.equipamiento}` : null,
    summary.areasComunes ? `Áreas comunes: ${summary.areasComunes}` : null,
    summary.beneficiosUbicacion ? `Beneficios de la ubicación: ${summary.beneficiosUbicacion}` : null,
    summary.condiciones ? `Condiciones y restricciones: ${summary.condiciones}` : null,
    summary.diferenciadores ? `Atributos diferenciadores: ${summary.diferenciadores}` : null,
    rawDescription?.trim() ? `\nDESCRIPCIÓN ADICIONAL DEL INMUEBLE:\n${rawDescription.trim()}` : null,
  ].filter(Boolean);

  return lines.join('\n');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req)) {
    return res.status(401).json({ error: 'No autorizado. Inicia sesión para continuar.' });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta configurar GEMINI_API_KEY en Vercel.' });
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const body = req.body as {
      action: 'extract' | 'generate' | 'regenerate_item';
      url?: string;
      rawDescription?: string;
      summary?: Partial<MetaPropertySummary>;
      tone?: string;
      useEmojis?: boolean;
      field?: 'primaryTexts' | 'headlines' | 'descriptions';
      index?: number;
      existingItems?: string[];
    };

    if (body.action === 'extract') {
      const url = (body.url || '').trim();
      const validationError = isPrivateOrInvalidUrl(url);
      if (validationError) {
        return res.status(400).json({ error: validationError });
      }

      let pageText: string;
      try {
        pageText = await fetchListingText(url);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'No se pudo abrir el enlace.';
        return res.status(422).json({
          error: `${msg} Por favor pega manualmente la descripción del inmueble.`,
        });
      }

      const extractResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Extrae la información inmobiliaria disponible de este anuncio publicado. No inventes datos; si un campo no aparece, déjalo como cadena vacía "".\n\n${pageText}`,
              },
            ],
          },
        ],
        config: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              codigo: { type: Type.STRING },
              tipoInmueble: { type: Type.STRING },
              operacion: { type: Type.STRING },
              distritoUbicacion: { type: Type.STRING },
              precioMoneda: { type: Type.STRING },
              areas: { type: Type.STRING },
              dormitorios: { type: Type.STRING },
              banos: { type: Type.STRING },
              estacionamientos: { type: Type.STRING },
              antiguedad: { type: Type.STRING },
              mantenimiento: { type: Type.STRING },
              equipamiento: { type: Type.STRING },
              areasComunes: { type: Type.STRING },
              beneficiosUbicacion: { type: Type.STRING },
              condiciones: { type: Type.STRING },
              diferenciadores: { type: Type.STRING },
            },
            required: [
              'codigo',
              'tipoInmueble',
              'operacion',
              'distritoUbicacion',
              'precioMoneda',
              'areas',
              'dormitorios',
              'banos',
              'estacionamientos',
              'antiguedad',
              'mantenimiento',
              'equipamiento',
              'areasComunes',
              'beneficiosUbicacion',
              'condiciones',
              'diferenciadores',
            ],
          },
        },
      });

      const extracted = JSON.parse(extractResponse.text || '{}') as MetaPropertySummary;
      return res.status(200).json({ summary: extracted });
    }

    const material = buildSummaryText(body.summary || {}, body.rawDescription || '');
    if (!material.trim()) {
      return res.status(400).json({
        error: 'Ingresa o extrae información del inmueble antes de generar la campaña.',
      });
    }

    const tone = body.tone || 'Profesional y persuasivo';
    const emojiRule = body.useEmojis
      ? 'Puedes usar pocos emojis estratégicos y profesionales (máximo 2-3 por texto principal; opcional en títulos).'
      : 'NO uses ningún emoji en ningún texto, título ni descripción.';

    if (body.action === 'generate') {
      const prompt = `Eres especialista en Meta Ads (Facebook e Instagram) para el mercado inmobiliario peruano.
Genera una campaña publicitaria completa para captar compradores o inquilinos calificados, obtener consultas por WhatsApp y concretar visitas.

TONO COMERCIAL: ${tone}
REGLA DE EMOJIS: ${emojiRule}

REGLAS OBLIGATORIAS:
- No inventes características, precios, ubicaciones ni condiciones. Usa solo la información confirmada.
- Respeta la moneda original del inmueble.
- Redacta en español natural y persuasivo para el mercado peruano.
- No incluyas hashtags innecesarios.
- Evita afirmaciones engañosas, promesas no verificadas o expresiones discriminatorias (cumple políticas de Meta Ads para vivienda).
- primaryTexts: EXACTAMENTE 5 textos principales con estos 5 enfoques distintos en orden:
  1) Ubicación y estilo de vida
  2) Comodidad y características del inmueble
  3) Oportunidad comercial y precio
  4) Beneficios y atributos diferenciadores
  5) Enfoque comercial directo orientado a la conversión
  Cada texto principal debe abrir con un gancho distinto, destacar beneficios relevantes e incluir llamada a la acción hacia WhatsApp y visitas.
- headlines: EXACTAMENTE 5 títulos breves, distintos entre sí, orientados a captar la atención, preferentemente de hasta 40 caracteres.
- descriptions: EXACTAMENTE 5 descripciones breves y complementarias (priorizar hasta 30 caracteres cuando sea viable, sin repetir literalmente títulos o textos principales).
- recommendedCTA: elige la más adecuada entre "Enviar mensaje de WhatsApp", "Más información" o "Contactarnos".

INFORMACIÓN DEL INMUEBLE:
${material}`;

      const genRes = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          temperature: 0.45,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              primaryTexts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              headlines: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              descriptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendedCTA: { type: Type.STRING },
            },
            required: ['primaryTexts', 'headlines', 'descriptions', 'recommendedCTA'],
          },
        },
      });

      const parsed = JSON.parse(genRes.text || '{}') as {
        primaryTexts?: string[];
        headlines?: string[];
        descriptions?: string[];
        recommendedCTA?: string;
      };

      const primaryTexts = (parsed.primaryTexts || []).map((s) => s.trim()).filter(Boolean);
      const headlines = (parsed.headlines || []).map((s) => s.trim()).filter(Boolean);
      const descriptions = (parsed.descriptions || []).map((s) => s.trim()).filter(Boolean);

      if (primaryTexts.length !== 5 || headlines.length !== 5 || descriptions.length !== 5) {
        return res.status(502).json({
          error: `La IA devolvió ${primaryTexts.length}/5 textos, ${headlines.length}/5 títulos y ${descriptions.length}/5 descripciones. Intenta generar nuevamente.`,
        });
      }

      return res.status(200).json({
        primaryTexts,
        headlines,
        descriptions,
        recommendedCTA: parsed.recommendedCTA || 'Enviar mensaje de WhatsApp',
      });
    }

    if (body.action === 'regenerate_item') {
      const field = body.field;
      const index = Number(body.index ?? 0);
      const existing = (body.existingItems || []).filter((_, i) => i !== index);

      const approachLabels = [
        'Ubicación y estilo de vida',
        'Comodidad y características del inmueble',
        'Oportunidad comercial y precio',
        'Beneficios y atributos diferenciadores',
        'Enfoque comercial directo orientado a la conversión',
      ];

      const fieldInstruction =
        field === 'primaryTexts'
          ? `Genera 1 nuevo texto principal con el enfoque "${approachLabels[index] || 'Comercial'}", gancho atractivo y llamada a la acción.`
          : field === 'headlines'
          ? 'Genera 1 nuevo título publicitario breve y atractivo (preferentemente de hasta 40 caracteres).'
          : 'Genera 1 nueva descripción breve y persuasiva (priorizar hasta 30 caracteres cuando sea viable).';

      const regenPrompt = `Eres especialista en Meta Ads inmobiliario (Perú).
TONO: ${tone}
REGLA DE EMOJIS: ${emojiRule}
${fieldInstruction}
NO repitas ni dupliques estas alternativas existentes:
${existing.map((e, i) => `${i + 1}. ${e}`).join('\n')}

INFORMACIÓN DEL INMUEBLE:
${material}`;

      const regenRes = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: regenPrompt }] }],
        config: {
          temperature: 0.6,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              value: { type: Type.STRING },
            },
            required: ['value'],
          },
        },
      });

      const parsed = JSON.parse(regenRes.text || '{}') as { value?: string };
      if (!parsed.value?.trim()) {
        throw new Error('No se pudo regenerar la alternativa.');
      }
      return res.status(200).json({ value: parsed.value.trim() });
    }

    return res.status(400).json({ error: 'Acción no válida.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error en Meta Ads API.';
    return res.status(500).json({ error: message });
  }
}
