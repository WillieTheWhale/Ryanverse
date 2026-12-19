// pdfkit ships no types of its own. The CV's PDF (src/pages/cv.pdf.ts) uses a small part of it.
declare module 'pdfkit' {
  const PDFDocument: any;
  export default PDFDocument;
}
