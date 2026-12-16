declare module 'pdfkit' {
  type PDFColor = [number, number, number];

  interface PDFDocumentOptions {
    size?: string;
    margins?: { top: number; left: number; right: number; bottom: number };
  }

  class PDFDocument {
    constructor(options?: PDFDocumentOptions);
    readonly page: { width: number; height: number };
    rect(x: number, y: number, w: number, h: number): PDFDocument;
    fill(color: string | PDFColor): PDFDocument;
    fillColor(color: string | PDFColor): PDFDocument;
    fontSize(size: number): PDFDocument;
    font(name: string): PDFDocument;
    text(text: string, x: number, y: number, options?: { width?: number; align?: 'left' | 'center' | 'right'; continued?: boolean }): PDFDocument;
    save(): void;
    restore(): void;
    translate(x: number, y: number): void;
    rotate(degrees: number): void;
    lineWidth(w: number): PDFDocument;
    strokeColor(color: string | PDFColor): PDFDocument;
    pipe(nodeStream: unknown): void;
    end(): void;
  }

  const PDFKit: { new (options?: PDFDocumentOptions): PDFDocument };
  export default PDFKit;
}
