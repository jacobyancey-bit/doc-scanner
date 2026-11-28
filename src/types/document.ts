export type DocumentCategory =
  | 'Receipt'
  | 'Invoice'
  | 'Contract'
  | 'ID / Tax'
  | 'Personal'
  | 'Other';

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Receipt',
  'Invoice',
  'Contract',
  'ID / Tax',
  'Personal',
  'Other',
];

export interface DocumentPage {
  id: string;
  pageNumber: number;
  imageUri: string;
  width?: number;
  height?: number;
}

export interface ScannedDocument {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  pageCount: number;
  pages: DocumentPage[];
  pdfUri?: string;
  fileSizeBytes?: number;
  syncStatus: 'local' | 'synced' | 'pending';
  category?: DocumentCategory;
  notes?: string;
}

/**
 * Universal payload structure for transferring scanned documents
 * to the authorized dangling-dice-studios.com web session endpoint.
 */
export interface WebSyncPayload {
  sessionId: string;
  title: string;
  pdfBase64: string;
  timestamp: string;
}
