// The CV as a PDF, made from the same files as the CV page.
import type { APIRoute } from 'astro';
import PDFDocument from 'pdfkit';
import regular from '@fontsource/stix-two-text/files/stix-two-text-latin-400-normal.woff?inline';
import italic from '@fontsource/stix-two-text/files/stix-two-text-latin-400-italic.woff?inline';
import semibold from '@fontsource/stix-two-text/files/stix-two-text-latin-600-normal.woff?inline';
import { getAwards, getPublications, getSite, getWords, rolesBySection, KINDS } from '../lib/content';
import { fullDate, monthYear, range } from '../lib/dates';
import { plain } from '../lib/markdoc';

/** The typefaces travel inside this file (as data: addresses), so the server needs no font files beside it. */
const font = (address: string) => Buffer.from(address.slice(address.indexOf(',') + 1), 'base64');

export const GET: APIRoute = async ({ site: siteUrl }) => {
  const [site, sections, pubs, awards, w] = await Promise.all([getSite(), rolesBySection(), getPublications(), getAwards(), getWords()]);
  const doc = new PDFDocument({ size: 'LETTER', margins: { top: 54, bottom: 50, left: 66, right: 66 }, info: { Title: `${site.name}: curriculum vitae`, Author: site.name }, lang: 'en-US', tagged: false, font: null as unknown as string });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));
  doc.registerFont('r', font(regular));
  doc.registerFont('i', font(italic));
  doc.registerFont('b', font(semibold));

  const INK = '#292B2B', INK2 = '#5A5C5C', RULE = '#C9C9C6';
  const L = doc.page.margins.left, W = doc.page.width - L - doc.page.margins.right, COL = 104, GAP = 12;
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const room = (h: number) => { if (doc.y + h > bottom()) doc.addPage(); };

  doc.font('r').fontSize(23).fillColor(INK).text(site.name, L, doc.y);
  const real = siteUrl && !siteUrl.hostname.endsWith('.invalid') ? siteUrl.href.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
  const contact = [site.contactEmail, real, site.linkedin ? site.linkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : ''].filter(Boolean).join('   ·   ');
  doc.moveDown(0.15).fontSize(10).fillColor(INK2).text(contact || w.cvLine);

  const heading = (label: string) => {
    room(46);
    doc.moveDown(0.95);
    doc.font('b').fontSize(8.6).fillColor(INK).text(label.toUpperCase(), L, doc.y, { characterSpacing: 1.1 });
    const y = doc.y + 2.5;
    doc.moveTo(L, y).lineTo(L + W, y).lineWidth(0.5).strokeColor(RULE).stroke();
    doc.y = y + 6;
  };
  const row = (when: string, bold: string, rest: string, more?: string, link?: string) => {
    const x = L + COL + GAP, w = W - COL - GAP;
    doc.font('r').fontSize(10.2);
    const h = doc.heightOfString(`${bold}${rest}`, { width: w }) + (more ? doc.heightOfString(more, { width: w }) + 1 : 0);
    room(h + 4);
    const y = doc.y;
    doc.font('r').fontSize(9.4).fillColor(INK2).text(when, L, y + 0.8, { width: COL, lineBreak: false });
    doc.fontSize(10.2).fillColor(INK);
    if (bold) doc.font('b').text(bold, x, y, { width: w, continued: !!rest });
    if (rest) doc.font('r').text(rest, bold ? undefined : x, bold ? undefined : y, { width: w, link: link || undefined, underline: false });
    if (more) doc.font('r').fillColor(INK2).text(more, x, doc.y + 0.5, { width: w });
    doc.y += 3.1;
  };

  for (const s of sections) {
    heading(s.label);
    for (const r of s.roles) row(range(r.start, r.end, r.current), r.title, r.place ? `, ${r.place}` : '', plain(r.description) || undefined);
  }
  if (pubs.length) {
    heading(w.cvPublications);
    for (const p of pubs) {
      const where = [p.venue, p.dateLabel || fullDate(p.date)].filter(Boolean).join(', ') + (p.details ? `. ${p.details}` : p.kind === 'abstract' ? `. ${KINDS[p.kind]}` : '');
      row(String(new Date(p.date + 'T00:00:00Z').getUTCFullYear()), '', p.title, [where, p.authors].filter(Boolean).join('\n'), p.url || undefined);
    }
  }
  if (awards.length) {
    heading(w.cvAwards);
    for (const a of awards) row(monthYear(a.date), '', a.title + (a.place ? `, ${a.place}` : '') + (a.description ? ` · ${plain(a.description).replace(/\.$/, '')}` : ''), undefined, a.url || undefined);
  }
  if (site.languages) {
    heading(w.cvLanguages);
    doc.font('r').fontSize(10.4).fillColor(INK).text(site.languages, L, doc.y, { width: W });
  }
  doc.end();
  return new Response(new Uint8Array(await done), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="ryan-parsaee-cv.pdf"' } });
};
