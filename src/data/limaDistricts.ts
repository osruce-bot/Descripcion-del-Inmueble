export function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/(^|[\s\-/.,(])([a-záéíóúüñ])/g, (_, sep: string, char: string) => {
      return `${sep}${char.toUpperCase()}`;
    });
}

export function normalizeForSearch(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export interface DistrictOption {
  name: string;
  zone: string;
}

const LIMA_METROPOLITANA = [
  'Ancón',
  'Ate',
  'Barranco',
  'Breña',
  'Carabayllo',
  'Chaclacayo',
  'Chorrillos',
  'Cieneguilla',
  'Comas',
  'El Agustino',
  'Independencia',
  'Jesús María',
  'La Molina',
  'La Victoria',
  'Lima',
  'Lince',
  'Los Olivos',
  'Lurigancho',
  'Lurín',
  'Magdalena del Mar',
  'Miraflores',
  'Pachacámac',
  'Pucusana',
  'Pueblo Libre',
  'Puente Piedra',
  'Punta Hermosa',
  'Punta Negra',
  'Rímac',
  'San Bartolo',
  'San Borja',
  'San Isidro',
  'San Juan de Lurigancho',
  'San Juan de Miraflores',
  'San Luis',
  'San Martín de Porres',
  'San Miguel',
  'Santa Anita',
  'Santa María del Mar',
  'Santa Rosa',
  'Santiago de Surco',
  'Surquillo',
  'Villa El Salvador',
  'Villa María del Triunfo',
];

const CALLAO = [
  'Bellavista',
  'Callao',
  'Carmen de la Legua Reynoso',
  'La Perla',
  'La Punta',
  'Mi Perú',
  'Ventanilla',
];

const PROVINCIAS_LIMA: Array<{ province: string; districts: string[] }> = [
  {
    province: 'Barranca',
    districts: ['Barranca', 'Paramonga', 'Pativilca', 'Supe', 'Supe Puerto'],
  },
  {
    province: 'Cajatambo',
    districts: ['Cajatambo', 'Copa', 'Gorgor', 'Huancapón', 'Manás'],
  },
  {
    province: 'Canta',
    districts: [
      'Arahuay',
      'Canta',
      'Huamantanga',
      'Huaros',
      'Lachaqui',
      'San Buenaventura',
      'Santa Rosa de Quives',
    ],
  },
  {
    province: 'Cañete',
    districts: [
      'Asia',
      'Calango',
      'Cerro Azul',
      'Chilca',
      'Coayllo',
      'Imperial',
      'Lunahuaná',
      'Mala',
      'Nuevo Imperial',
      'Pacarán',
      'Quilmaná',
      'San Antonio',
      'San Luis de Cañete',
      'San Vicente de Cañete',
      'Santa Cruz de Flores',
      'Zúñiga',
    ],
  },
  {
    province: 'Huaral',
    districts: [
      'Atavillos Alto',
      'Atavillos Bajo',
      'Aucallama',
      'Chancay',
      'Huaral',
      'Ihuarí',
      'Lampián',
      'Pacaraos',
      'San Miguel de Acos',
      'Santa Cruz de Andamarca',
      'Sumbilca',
      'Veintisiete de Noviembre',
    ],
  },
  {
    province: 'Huarochirí',
    districts: [
      'Antioquía',
      'Callahuanca',
      'Carampoma',
      'Chicla',
      'Cuenca',
      'Huachupampa',
      'Huanza',
      'Huarochirí',
      'Lahuaytambo',
      'Langa',
      'Laraos',
      'Mariatana',
      'Matucana',
      'Ricardo Palma',
      'San Andrés de Tupicocha',
      'San Antonio de Chaclla',
      'San Bartolomé',
      'San Damián',
      'San Juan de Iris',
      'San Juan de Tantaranche',
      'San Lorenzo de Quinti',
      'San Mateo',
      'San Mateo de Otao',
      'San Pedro de Casta',
      'San Pedro de Huancayre',
      'Sangallaya',
      'Santa Cruz de Cocachacra',
      'Santa Eulalia',
      'Santiago de Anchucaya',
      'Santiago de Tuna',
      'Santo Domingo de los Olleros',
      'Surco',
    ],
  },
  {
    province: 'Huaura',
    districts: [
      'Ámbar',
      'Caleta de Carquín',
      'Checras',
      'Huacho',
      'Hualmay',
      'Huaura',
      'Leoncio Prado',
      'Paccho',
      'Santa Leonor',
      'Santa María',
      'Sayán',
      'Végueta',
    ],
  },
  {
    province: 'Oyón',
    districts: ['Andajes', 'Caujul', 'Cochamarca', 'Naván', 'Oyón', 'Pachangara'],
  },
  {
    province: 'Yauyos',
    districts: [
      'Alis',
      'Ayauca',
      'Ayaviri',
      'Azángaro',
      'Cacra',
      'Carania',
      'Catahuasi',
      'Chocos',
      'Cochas',
      'Colonia',
      'Hongos',
      'Huampara',
      'Huancaya',
      'Huangáscar',
      'Huantán',
      'Huañec',
      'Laraos (Yauyos)',
      'Lincha',
      'Madeán',
      'Miraflores (Yauyos)',
      'Omas',
      'Putinza',
      'Quinches',
      'Quinocay',
      'San Joaquín',
      'San Pedro de Pilas',
      'Tanta',
      'Tauripampa',
      'Tomas',
      'Tupe',
      'Viñac',
      'Vitis',
      'Yauyos',
    ],
  },
];

export const ALL_DISTRICTS: DistrictOption[] = [
  ...LIMA_METROPOLITANA.map((name) => ({ name: toTitleCase(name), zone: 'Lima Metropolitana' })),
  ...CALLAO.map((name) => ({ name: toTitleCase(name), zone: 'Callao' })),
  ...PROVINCIAS_LIMA.flatMap((p) =>
    p.districts.map((name) => ({
      name: toTitleCase(name),
      zone: `Provincia de ${p.province}`,
    }))
  ),
];
