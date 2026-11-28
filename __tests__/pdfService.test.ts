import { PDFService } from '../src/services/pdfService';

describe('PDFService Sanitization & Zero-Retention', () => {
  describe('sanitizeTitle', () => {
    it('preserves clean alphanumeric titles', () => {
      expect(PDFService.sanitizeTitle('Invoice_2026-11')).toBe('Invoice_2026-11');
      expect(PDFService.sanitizeTitle('Receipt123')).toBe('Receipt123');
    });

    it('strips directory traversal sequences and special characters', () => {
      expect(PDFService.sanitizeTitle('../../etc/passwd')).toBe('______etc_passwd');
      expect(PDFService.sanitizeTitle('Document; rm -rf /;')).toBe('Document__rm_-rf___');
      expect(PDFService.sanitizeTitle('Scan <script>alert(1)</script>')).toBe('Scan__script_alert_1___script_');
    });

    it('falls back to default title on empty input', () => {
      expect(PDFService.sanitizeTitle('')).toBe('Document');
      expect(PDFService.sanitizeTitle('???///')).toBe('Document');
    });

    it('truncates excessively long titles to 80 characters', () => {
      const longTitle = 'A'.repeat(200);
      const sanitized = PDFService.sanitizeTitle(longTitle);
      expect(sanitized.length).toBe(80);
    });
  });

  describe('shredAllStorage', () => {
    it('executes deleteAsync for document files without errors', async () => {
      await expect(PDFService.shredAllStorage()).resolves.not.toThrow();
    });
  });
});
