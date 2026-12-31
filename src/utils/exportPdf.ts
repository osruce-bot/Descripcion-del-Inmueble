import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { TDocumentDefinitions, Content } from 'pdfmake/interfaces';
import type { AdSection } from '../types';

// Attach bundled Roboto fonts to pdfMake
const vfsContainer = pdfFonts as unknown as { pdfMake?: { vfs: Record<string, string> }; vfs?: Record<string, string> };
(pdfMake as unknown as { vfs: Record<string, string> }).vfs =
  vfsContainer.pdfMake?.vfs || vfsContainer.vfs || (pdfFonts as unknown as Record<string, string>);

function sanitizeFileName(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'anuncio-inmueble';
}

/**
 * Genera PDF respetando la Preferencia Permanente de Oscar:
 * - Párrafos de texto corrido justificados (alineados a ambos márgenes, última línea a la izquierda).
 * - Márgenes uniformes y seguros en todas las hojas (56pt ~ 2cm).
 * - Títulos y viñetas con alineación izquierda para legibilidad.
 */
export function exportAdToPdf(title: string, sections: AdSection[]): void {
  const content: Content[] = [
    {
      text: title,
      fontSize: 13,
      bold: true,
      color: '#0B1F3A',
      alignment: 'left',
      margin: [0, 0, 0, 14],
    },
  ];

  for (const section of sections) {
    content.push({
      text: section.heading,
      fontSize: 11,
      bold: true,
      color: '#0F172A',
      alignment: 'left',
      margin: [0, 10, 0, 6],
    });

    if (section.type === 'bullets') {
      content.push({
        ul: section.content.map((item) => ({
          text: item,
          fontSize: 10.5,
          lineHeight: 1.35,
          alignment: 'left',
          margin: [0, 0, 0, 3],
        })),
        margin: [10, 0, 0, 8],
      });
    } else {
      for (const para of section.content) {
        content.push({
          text: para,
          fontSize: 10.5,
          lineHeight: 1.4,
          alignment: 'justify',
          margin: [0, 0, 0, 8],
        });
      }
    }
  }

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [56, 56, 56, 56],
    defaultStyle: {
      font: 'Roboto',
      color: '#1E293B',
    },
    content,
  };

  pdfMake.createPdf(docDefinition).download(`${sanitizeFileName(title)}.pdf`);
}
