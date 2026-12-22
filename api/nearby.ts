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

  if (amenity === 'hospital' || amenity === 'clinic') return 'Clínicas y hospitales';
  if (amenity === 'university' || amenity === 'college') return 'Universidades e institutos';
  if (amenity === 'school' || amenity === 'kindergarten') return 'Colegios';
  if (shop === 'supermarket' || shop === 'mall' || shop === 'department_store')
    return 'Supermercados y centros comerciales';
  if (leisure === 'park') return 'Parques';
  if (railway === 'station' || amenity === 'bus_station') return 'Transporte';
  return null;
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

    const queryText = [address?.trim(), district?.trim(), 'Lima, Peru']
      .filter(Boolean)
      .join(', ');

    if (!address?.trim() && !district?.trim()) {
      return res.status(400).json({
        error: 'Ingresa la dirección o el distrito del inmueble para geolocalizar.',
      });
    }

    // 1. Geocode address via OpenStreetMap Nominatim
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pe&q=${encodeURIComponent(
      queryText
    )}`;
    const geoRes = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'RemaxDescripcionInmueble/1.0 (osruce@gmail.com)',
        'Accept-Language': 'es',
      },
    });

    if (!geoRes.ok) {
      throw new Error('No se pudo consultar el servicio de geolocalización.');
    }

    const geoData = (await geoRes.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;

    if (!geoData || geoData.length === 0) {
      return res.status(404).json({
        error:
          'No se encontró la ubicación exacta en el mapa. Verifica la dirección y el distrito.',
      });
    }

    const lat = Number(geoData[0].lat);
    const lon = Number(geoData[0].lon);

    // 2. Query Overpass API within 1000m radius
    const overpassQuery = `
      [out:json][timeout:15];
      (
        node(around:1000,${lat},${lon})["amenity"~"^(school|kindergarten|university|college|clinic|hospital|bus_station)$"]["name"];
        way(around:1000,${lat},${lon})["amenity"~"^(school|kindergarten|university|college|clinic|hospital|bus_station)$"]["name"];
        node(around:1000,${lat},${lon})["shop"~"^(supermarket|mall|department_store)$"]["name"];
        way(around:1000,${lat},${lon})["shop"~"^(supermarket|mall|department_store)$"]["name"];
        node(around:1000,${lat},${lon})["leisure"="park"]["name"];
        way(around:1000,${lat},${lon})["leisure"="park"]["name"];
        node(around:1000,${lat},${lon})["railway"="station"]["name"];
      );
      out center 120;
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

    const seen = new Set<string>();
    const places: NearbyPlace[] = [];

    for (const el of overpassJson.elements || []) {
      const tags = el.tags || {};
      const name = tags.name?.trim();
      if (!name) continue;
      const category = classifyElement(tags);
      if (!category) continue;

      const elLat = el.lat ?? el.center?.lat;
      const elLon = el.lon ?? el.center?.lon;
      if (elLat === undefined || elLon === undefined) continue;

      const key = `${category}:${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const distanceMeters = haversineMeters(lat, lon, elLat, elLon);
      if (distanceMeters <= 1000) {
        places.push({ name, category, distanceMeters });
      }
    }

    places.sort((a, b) => a.distanceMeters - b.distanceMeters);

    return res.status(200).json({
      coordinates: { lat, lon },
      displayName: geoData[0].display_name,
      places: places.slice(0, 35),
      source: 'OpenStreetMap (Nominatim + Overpass API)',
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error al consultar entorno en 1 km.';
    return res.status(500).json({ error: message });
  }
}
