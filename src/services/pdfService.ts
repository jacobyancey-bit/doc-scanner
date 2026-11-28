import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { DocumentPage, ScannedDocument } from '../types/document';

export type PDFQuality = 'compact' | 'standard' | 'hd';

export interface PDFExportOptions {
  quality?: PDFQuality;
  watermarkText?: string;
}

export class PDFService {
  /**
   * Sanitizes title string to prevent path traversal and shell injection.
   */
  static sanitizeTitle(documentTitle: string): string {
    if (!documentTitle || typeof documentTitle !== 'string') return 'Document';
    const cleaned = documentTitle.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+$/, '');
    return cleaned.slice(0, 80) || 'Document';
  }

  /**
   * Generates a multi-page PDF from scanned page images.
   * Supports Quality Profiles (compact, standard, hd) and optional watermarking.
   */
  static async createPDFFromPages(
    pages: DocumentPage[],
    documentTitle: string,
    options: PDFExportOptions = {}
  ): Promise<string> {
    if (!pages || pages.length === 0) {
      throw new Error('At least one page is required to generate a PDF.');
    }

    const { quality = 'standard', watermarkText } = options;
    const pdfDoc = await PDFDocument.create();

    // Embed font if watermark requested
    let helveticaFont;
    if (watermarkText) {
      helveticaFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    }

    for (const page of pages) {
      // Read local image as base64
      const imageBase64 = await FileSystem.readAsStringAsync(page.imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Embed image with magic-byte detection and cross-format fallback
      let embeddedImage;
      const isPngMagic = imageBase64.startsWith('iVBORw0KGgo');
      const isJpgMagic = imageBase64.startsWith('/9j/');

      if (isPngMagic || (!isJpgMagic && page.imageUri.toLowerCase().endsWith('.png'))) {
        try {
          embeddedImage = await pdfDoc.embedPng(imageBase64);
        } catch {
          embeddedImage = await pdfDoc.embedJpg(imageBase64);
        }
      } else {
        try {
          embeddedImage = await pdfDoc.embedJpg(imageBase64);
        } catch {
          embeddedImage = await pdfDoc.embedPng(imageBase64);
        }
      }

      // Calculate target dimensions based on quality profile
      let targetWidth = embeddedImage.width;
      let targetHeight = embeddedImage.height;

      if (quality === 'compact') {
        const MAX_DIM = 900;
        if (targetWidth > MAX_DIM || targetHeight > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / targetWidth, MAX_DIM / targetHeight);
          targetWidth = Math.round(targetWidth * ratio);
          targetHeight = Math.round(targetHeight * ratio);
        }
      } else if (quality === 'standard') {
        const MAX_DIM = 1600;
        if (targetWidth > MAX_DIM || targetHeight > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / targetWidth, MAX_DIM / targetHeight);
          targetWidth = Math.round(targetWidth * ratio);
          targetHeight = Math.round(targetHeight * ratio);
        }
      }
      // 'hd' leaves targetWidth / targetHeight at 100% native resolution

      // Add page with standard fitting
      const pdfPage = pdfDoc.addPage([targetWidth, targetHeight]);
      pdfPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: targetWidth,
        height: targetHeight,
      });

      // Draw watermark if configured (Pro feature)
      if (watermarkText && helveticaFont) {
        const fontSize = Math.max(24, Math.round(targetWidth / 18));
        const textWidth = helveticaFont.widthOfTextAtSize(watermarkText, fontSize);
        pdfPage.drawText(watermarkText, {
          x: (targetWidth - textWidth) / 2,
          y: targetHeight / 2,
          size: fontSize,
          font: helveticaFont,
          color: rgb(0.85, 0.2, 0.2),
          opacity: 0.35,
          rotate: degrees(45),
        });
      }
    }

    // Save PDF as Base64
    const pdfBase64 = await pdfDoc.saveAsBase64({ dataUri: false });

    // Output to app documents directory
    const sanitizedTitle = this.sanitizeTitle(documentTitle);
    const outputUri = `${FileSystem.documentDirectory}${sanitizedTitle}_${Date.now()}.pdf`;

    await FileSystem.writeAsStringAsync(outputUri, pdfBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    return outputUri;
  }

  /**
   * Triggers the Android Native Share Sheet to export or save the PDF.
   */
  static async sharePDF(pdfUri: string, dialogTitle: string = 'Share Document'): Promise<void> {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('Sharing is not available on this device');
    }
    await Sharing.shareAsync(pdfUri, {
      mimeType: 'application/pdf',
      dialogTitle,
    });
  }

  /**
   * Reads PDF as base64 string for direct upload/sync to your website API.
   */
  static async exportPDFBase64(pdfUri: string): Promise<string> {
    return await FileSystem.readAsStringAsync(pdfUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  }

  /**
   * Zero-Retention File Shredder:
   * Permanently deletes generated PDF files and cached scan page images from physical device storage.
   */
  static async deleteDocumentFiles(doc: ScannedDocument): Promise<void> {
    try {
      if (doc.pdfUri) {
        await FileSystem.deleteAsync(doc.pdfUri, { idempotent: true });
      }

      for (const page of doc.pages) {
        if (page.imageUri) {
          await FileSystem.deleteAsync(page.imageUri, { idempotent: true });
        }
      }
    } catch (error) {
      console.warn('Physical file shredding notice:', error);
    }
  }

  /**
   * Physically shreds all stored PDFs and cached images in the document directory.
   */
  static async shredAllStorage(): Promise<void> {
    try {
      const docDir = FileSystem.documentDirectory;
      if (!docDir) return;

      const files = await FileSystem.readDirectoryAsync(docDir);
      for (const file of files) {
        if (
          file.endsWith('.pdf') ||
          file.endsWith('.jpg') ||
          file.endsWith('.jpeg') ||
          file.endsWith('.png')
        ) {
          await FileSystem.deleteAsync(`${docDir}${file}`, { idempotent: true });
        }
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('PDFService.shredAllStorage error:', err);
      }
    }
  }

  /**
   * Startup Garbage Collection:
   * Removes temporary PDF files older than 24 hours from interrupted sessions.
   */
  static async cleanupOrphanedFiles(): Promise<void> {
    try {
      const docDir = FileSystem.documentDirectory;
      if (!docDir) return;

      const files = await FileSystem.readDirectoryAsync(docDir);
      const now = Date.now();
      const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

      for (const file of files) {
        if (file.endsWith('.pdf')) {
          const fileUri = `${docDir}${file}`;
          const info = await FileSystem.getInfoAsync(fileUri);
          if (info.exists && info.modificationTime) {
            const age = now - (info.modificationTime * 1000);
            if (age > MAX_AGE_MS) {
              await FileSystem.deleteAsync(fileUri, { idempotent: true });
            }
          }
        }
      }
    } catch {
      // Non-blocking silent background garbage collection
    }
  }
}
