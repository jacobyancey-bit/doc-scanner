import { StorageService } from '../src/services/storageService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { ScannedDocument } from '../src/types/document';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('expo-file-system', () => ({
  getInfoAsync: jest.fn(),
}));

describe('StorageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockDoc: ScannedDocument = {
    id: 'doc_1',
    title: 'Tax_Document',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    pageCount: 1,
    pages: [{ id: 'p1', pageNumber: 1, imageUri: 'file:///path/page1.jpg' }],
    pdfUri: 'file:///path/doc.pdf',
    syncStatus: 'local',
  };

  it('loads and verifies existing documents from storage', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify([mockDoc]));
    (FileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });

    const result = await StorageService.loadDocuments();
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('doc_1');
  });

  it('filters out orphaned documents whose files no longer exist on disk', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify([mockDoc]));
    (FileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });

    const result = await StorageService.loadDocuments();
    expect(result).toHaveLength(0);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@docscanner_documents_v1', '[]');
  });

  it('saves new documents to storage', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify([]));

    await StorageService.saveDocument(mockDoc);
    expect(AsyncStorage.setItem).toHaveBeenCalled();
    const savedData = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
    expect(savedData[0].id).toBe('doc_1');
  });

  it('deletes document from storage by id', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify([mockDoc]));
    (FileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });

    await StorageService.deleteDocument('doc_1');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@docscanner_documents_v1', '[]');
  });

  it('clears all storage entries', async () => {
    await StorageService.clearAll();
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('@docscanner_documents_v1');
  });
});
