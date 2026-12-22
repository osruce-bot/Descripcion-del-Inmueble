import { Document, Packer, Paragraph, TextRun } from 'docx';
import { saveAs } from 'file-saver';
import type { AdSection } from '../types';

function sanitizeFileName(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'anuncio-inmueble';
}

export async function exportAdToDocx(title: string, sections: AdSection[]): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 26, // 13pt
          font: 'Calibri',
        }),
      ],
    }),
  ];

  for (const section of sections) {
    children.push(
      new Paragraph({
        spacing: { before: 200, after: 100 },
        children: [
          new TextRun({
            text: section.heading,
            bold: true,
            size: 22, // 11pt
            font: 'Calibri',
          }),
        ],
      })
    );

    if (section.type === 'bullets') {
      for (const item of section.content) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: item,
                size: 22,
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    } else {
      for (const paragraphText of section.content) {
        children.push(
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: paragraphText,
                size: 22,
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${sanitizeFileName(title)}.docx`);
}
