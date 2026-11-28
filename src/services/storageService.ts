import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { ScannedDocument } from '../types/document';

const STORAGE_KEY = '@docscanner_documents_v1';

export const StorageService = {
  /**
   * Loads all saved documents from local storage.
   * Verifies that referenced files still exist on disk.
   */
  async loadDocuments(): Promise<ScannedDocument[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }

      const docs: ScannedDocument[] = JSON.parse(raw);
      if (!Array.isArray(docs)) {
        return [];
      }

      // Verify that at least one file (PDF or first page) still exists on disk
      const verifiedDocs: ScannedDocument[] = [];
      for (const doc of docs) {
        let exists = false;
        if (doc.pdfUri) {
          const info = await FileSystem.getInfoAsync(doc.pdfUri);
          exists = info.exists;
        }
        if (!exists && doc.pages && doc.pages.length > 0) {
          const firstPageUri = doc.pages[0].imageUri;
          if (firstPageUri) {
            const info = await FileSystem.getInfoAsync(firstPageUri);
            exists = info.exists;
          }
        }

        if (exists) {
          verifiedDocs.push(doc);
        }
      }

      // If any deleted files were pruned, update storage in background
      if (verifiedDocs.length !== docs.length) {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(verifiedDocs));
      }

      return verifiedDocs;
    } catch (error) {
      if (__DEV__) {
        console.warn('StorageService: Failed to load documents', error);
      }
      return [];
    }
  },

  /**
   * Persists a newly created document.
   */
  async saveDocument(doc: ScannedDocument): Promise<void> {
    try {
      const existing = await this.loadDocuments();
      const updated = [doc, ...existing.filter((d) => d.id !== doc.id)];
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (error) {
      if (__DEV__) {
        console.warn('StorageService: Failed to save document', error);
      }
    }
  },

  /**
   * Updates an existing document (e.g. rename title or syncStatus).
   */
  async updateDocument(updatedDoc: ScannedDocument): Promise<void> {
    try {
      const existing = await this.loadDocuments();
      const updated = existing.map((d) => (d.id === updatedDoc.id ? updatedDoc : d));
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (error) {
      if (__DEV__) {
        console.warn('StorageService: Failed to update document', error);
      }
    }
  },

  /**
   * Removes a document entry from local storage.
   */
  async deleteDocument(id: string): Promise<void> {
    try {
      const existing = await this.loadDocuments();
      const updated = existing.filter((d) => d.id !== id);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (error) {
      if (__DEV__) {
        console.warn('StorageService: Failed to delete document from storage', error);
      }
    }
  },

  /**
   * Clears all documents from storage (for data deletion compliance).
   */
  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      if (__DEV__) {
        console.warn('StorageService: Failed to clear storage', error);
      }
    }
  },
};
