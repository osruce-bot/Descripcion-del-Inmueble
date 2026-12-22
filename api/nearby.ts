import type { VercelRequest, VercelResponse } from '@vercel/node';

export interface NearbyPlace {
  name: string;
  category: string;
  distanceMeters: number;
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function classifyElement(tags: Record<string, string>): string | null {
  const amenity = tags.amenity || '';
  const shop = tags.shop || '';
  const leisure = tags.leisure || '';
  const railway = tags.railway || '';

  if (amenity === 'hospital' || amenity === 'clinic') return 'Clínica / Hospital';
  if (amenity === 'university' || amenity === 'college') return 'Universidad / Instituto';
  if (amenity === 'school') return 'Colegio';
  if (shop === 'supermarket' || shop === 'mall' || shop === 'department_store')
    return 'Supermercado / C. Comercial';
  if (leisure === 'park') return 'Parque';
  if (railway === 'station' || amenity === 'bus_station') return 'Transporte';
  return null;
}

const KNOWN_EMBLEMATIC_TERMS = [
  'wong',
  'vivanda',
  'plaza vea',
  'plazavea',
  'metro',
  'tottus',
  'makro',
  'larcomar',
  'jockey plaza',
  'real plaza',
  'open plaza',
  'la rambla',
  'caminos del inca',
  'chacarilla',
  'delgado',
  'anglo americana',
  'ricardo palma',
  'san felipe',
  'internacional',
  'javier prado',
  'rebagliati',
  'almenara',
  'casimiro ulloa',
  'dos de mayo',
  'loayza',
  'kennedy',
  'el olivar',
  'reducto',
  'del amor',
  'malecón',
  'malecon',
  'mariscal castilla',
  'pucp',
  'católica',
  'catolica',
  'universidad de lima',
  'pacífico',
  'pacifico',
  'upc',
  'usil',
  'udep',
  'piura',
  'utec',
  'esan',
  'usmp',
  'urp',
  'ricardo palma',
  'san marcos',
  'uni',
  'markham',
  'roosevelt',
  'san silvestre',
  'newton',
  'carmelitas',
  'santa maría',
  'santa maria',
  'inmaculada',
  'pestalozzi',
  'humboldt',
  'champagnat',
  'san agustín',
  'san agustin',
  'la salle',
  'recoleta',
  'villa maría',
  'villa maria',
  'santa úrsula',
  'santa ursula',
  'metropolitano',
  'estación',
  'estacion',
];

function isMinorPreschool(name: string): boolean {
  const lower = name.toLowerCase();
  return /\b(inicial|cuna|nido|guardería|guarderia|pronoi|wawa|ceba|jardín de niños|jardin de ninos)\b/i.test(
    lower
  );
}

function scoreImportance(
  name: string,
  tags: Record<string, string>,
  distanceMeters: number
): number {
  const lower = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let score = 0;

  // Known Peruvian brands, clinics, malls, universities, parks
  for (const term of KNOWN_EMBLEMATIC_TERMS) {
    const normTerm = term
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (lower.includes(normTerm)) {
      score += 100;
      break;
    }
  }

  // OpenStreetMap prominence signals
  if (tags.wikidata || tags.wikipedia) score += 60;
  if (tags.brand) score += 50;
  if (tags.website || tags['contact:website']) score += 15;
  if (tags.shop === 'mall') score += 40;
  if (tags.amenity === 'hospital' || tags.amenity === 'university') score += 35;

  // Penalize very small / obscure entities
  if (isMinorPreschool(name)) score -= 80;
  if (/\b(i\.e\.i\.|iei|637|\d{3,4})\b/i.test(lower)) score -= 40;

  // Proximity bonus (closer is better, up to +30)
  score += Math.max(0, Math.round((1000 - distanceMeters) / 33));

  return score;
}

function cleanAddressForGeocode(raw: string): string {
  return raw
    .replace(
      /\b(dpto|depto|departamento|int|interior|of|oficina|piso|torre|edif|edificio|block|mz|mza|manzana|lt|lote)\.?\s*[a-z0-9\-]+/gi,
      ''
    )
    .replace(/\bav\.?\s+/gi, 'Avenida ')
    .replace(/\bjr\.?\s+/gi, 'Jirón ')
    .replace(/\bca\.?\s+/gi, 'Calle ')
    .replace(/\bpsj\.?\s+/gi, 'Pasaje ')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

async function queryNominatim(q: string): Promise<{
  lat: number;
  lon: number;
  displayName: string;
} | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pe&q=${encodeURIComponent(
    q
  )}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'RemaxDescripcionInmueble/1.0 (osruce@gmail.com)',
      'Accept-Language': 'es',
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
  }>;
  if (!data || data.length === 0) return null;
  return {
    lat: Number(data[0].lat),
    lon: Number(data[0].lon),
    displayName: data[0].display_name,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  try {
    const { address, district } = req.body as {
      address?: string;
      district?: string;
    };

    const rawAddress = (address || '').trim();
    const rawDistrict = (district || '').trim();

    if (!rawAddress && !rawDistrict) {
      return res.status(400).json({
        error: 'Ingresa la dirección y el distrito del inmueble para verificar la ubicación.',
      });
    }

    const cleanedAddress = cleanAddressForGeocode(rawAddress);
    const streetOnly = cleanedAddress.replace(/\s+\d+[a-z]?$/i, '').trim();

    const candidates: string[] = [];
    if (cleanedAddress && rawDistrict) {
      candidates.push(`${cleanedAddress}, ${rawDistrict}, Lima, Peru`);
      candidates.push(`${cleanedAddress}, ${rawDistrict}, Peru`);
    }
    if (streetOnly && streetOnly !== cleanedAddress && rawDistrict) {
      candidates.push(`${streetOnly}, ${rawDistrict}, Lima, Peru`);
    }
    if (cleanedAddress && !rawDistrict) {
      candidates.push(`${cleanedAddress}, Lima, Peru`);
    }
    if (rawDistrict) {
      candidates.push(`${rawDistrict}, Lima, Peru`);
      candidates.push(`${rawDistrict}, Peru`);
    }

    let geo: { lat: number; lon: number; displayName: string } | null = null;
    for (const q of candidates) {
      geo = await queryNominatim(q);
      if (geo) break;
    }

    if (!geo) {
      return res.status(404).json({
        error:
          'No se pudo verificar la dirección y el distrito en el mapa. Revisa que el distrito y la calle estén escritos correctamente.',
      });
    }

    const { lat, lon, displayName } = geo;

    // 2. Query Overpass API within 1000m radius
    const overpassQuery = `
      [out:json][timeout:15];
      (
        node(around:1000,${lat},${lon})["amenity"~"^(school|university|college|clinic|hospital|bus_station)$"]["name"];
        way(around:1000,${lat},${lon})["amenity"~"^(school|university|college|clinic|hospital|bus_station)$"]["name"];
        node(around:1000,${lat},${lon})["shop"~"^(supermarket|mall|department_store)$"]["name"];
        way(around:1000,${lat},${lon})["shop"~"^(supermarket|mall|department_store)$"]["name"];
        node(around:1000,${lat},${lon})["leisure"="park"]["name"];
        way(around:1000,${lat},${lon})["leisure"="park"]["name"];
        node(around:1000,${lat},${lon})["railway"="station"]["name"];
      );
      out center 180;
    `;

    const overpassRes = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'RemaxDescripcionInmueble/1.0',
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
    });

    if (!overpassRes.ok) {
      throw new Error('No se pudo consultar los puntos de interés cercanos.');
    }

    const overpassJson = (await overpassRes.json()) as {
      elements?: Array<{
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const byCategory = new Map<
      string,
      Array<{ name: string; category: string; distanceMeters: number; score: number }>
    >();
    const seenNames = new Set<string>();

    for (const el of overpassJson.elements || []) {
      const tags = el.tags || {};
      const name = tags.name?.trim();
      if (!name) continue;
      const category = classifyElement(tags);
      if (!category) continue;
      if (category === 'Colegio' && isMinorPreschool(name)) continue;

      const elLat = el.lat ?? el.center?.lat;
      const elLon = el.lon ?? el.center?.lon;
      if (elLat === undefined || elLon === undefined) continue;

      const normKey = `${category}:${name
        .toLowerCase()
        .replace(/institucion educativa|colegio|parque|clinica|hospital/gi, '')
        .trim()}`;
      if (seenNames.has(normKey)) continue;
      seenNames.add(normKey);

      const distanceMeters = haversineMeters(lat, lon, elLat, elLon);
      if (distanceMeters > 1000) continue;

      const score = scoreImportance(name, tags, distanceMeters);
      const list = byCategory.get(category) || [];
      list.push({ name, category, distanceMeters, score });
      byCategory.set(category, list);
    }

    // Pick only the top 1 most emblematic/important & nearest per category (up to 2 for Supermercados/Parques if very prominent)
    const curated: NearbyPlace[] = [];
    const categoryOrder = [
      'Parque',
      'Supermercado / C. Comercial',
      'Clínica / Hospital',
      'Colegio',
      'Universidad / Instituto',
      'Transporte',
    ];

    for (const cat of categoryOrder) {
      const items = byCategory.get(cat) || [];
      if (items.length === 0) continue;
      items.sort((a, b) => b.score - a.score || a.distanceMeters - b.distanceMeters);
      const top = items[0];
      curated.push({
        name: top.name,
        category: top.category,
        distanceMeters: top.distanceMeters,
      });
    }

    curated.sort((a, b) => a.distanceMeters - b.distanceMeters);

    return res.status(200).json({
      coordinates: { lat, lon },
      displayName,
      places: curated,
      source: 'OpenStreetMap (Nominatim + Overpass API)',
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error al consultar entorno en 1 km.';
    return res.status(500).json({ error: message });
  }
}
