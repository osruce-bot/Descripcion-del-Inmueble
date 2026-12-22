export function calculateAntiguedad(
  anioOrText?: string,
  referenceYear: number = new Date().getFullYear()
): { label: string; years: number | null; year: number | null } {
  const raw = (anioOrText || '').trim();
  if (!raw) {
    return { label: '', years: null, year: null };
  }

  const yearMatch = raw.match(/^(19\d{2}|20\d{2})$/);
  if (yearMatch) {
    const year = Number(yearMatch[1]);
    const diff = referenceYear - year;
    if (diff <= 0) {
      return { label: `Estreno (Año ${year})`, years: 0, year };
    }
    if (diff === 1) {
      return { label: `1 año (Año ${year})`, years: 1, year };
    }
    return { label: `${diff} años (Año ${year})`, years: diff, year };
  }

  return { label: raw, years: null, year: null };
}
