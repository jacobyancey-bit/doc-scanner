import * as ImagePicker from 'expo-image-picker';
import { DocumentPage, ScannedDocument } from '../types/document';
import { PDFService } from './pdfService';

export class ImagePickerService {
  /**
   * Prompts the user to select one or more images from their photo gallery.
   * Compiles the selected images into a ScannedDocument and PDF.
   */
  static async pickImagesFromGallery(
    documentTitle?: string
  ): Promise<ScannedDocument | null> {
    // Request permission if not already granted
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      throw new Error('Gallery permission is required to import existing photos.');
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 0.9,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const pages: DocumentPage[] = result.assets.map((asset, index) => ({
      id: `gallery_page_${Date.now()}_${index}`,
      pageNumber: index + 1,
      imageUri: asset.uri,
      width: asset.width,
      height: asset.height,
    }));

    const title = documentTitle || `Import_${new Date().toISOString().slice(0, 10)}`;
    const pdfUri = await PDFService.createPDFFromPages(pages, title);

    const doc: ScannedDocument = {
      id: `doc_${Date.now()}`,
      title,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pageCount: pages.length,
      pages,
      pdfUri,
      syncStatus: 'local',
    };

    return doc;
  }
}
