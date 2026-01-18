import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export const FileService = {
  get documentDirectory(): string {
    return FileSystem.documentDirectory || '';
  },

  get cacheDirectory(): string {
    return FileSystem.cacheDirectory || '';
  },

  async readFile(filePath: string): Promise<string> {
    try {
      return await FileSystem.readAsStringAsync(filePath);
    } catch (error) {
      console.error('Error reading file:', error);
      throw error;
    }
  },

  async writeFile(filePath: string, content: string): Promise<void> {
    try {
      await FileSystem.writeAsStringAsync(filePath, content);
    } catch (error) {
      console.error('Error writing file:', error);
      throw error;
    }
  },

  async deleteFile(filePath: string): Promise<void> {
    try {
      await FileSystem.deleteAsync(filePath, { idempotent: true });
    } catch (error) {
      console.error('Error deleting file:', error);
      throw error;
    }
  },

  async downloadFile(
    url: string,
    destinationPath: string,
    onProgress?: (progress: number) => void
  ): Promise<string> {
    const callback = onProgress
      ? (downloadProgress: FileSystem.DownloadProgressData) => {
          const progress =
            downloadProgress.totalBytesWritten /
            downloadProgress.totalBytesExpectedToWrite;
          onProgress(progress);
        }
      : undefined;

    const downloadResumable = FileSystem.createDownloadResumable(
      url,
      destinationPath,
      {},
      callback
    );

    const result = await downloadResumable.downloadAsync();
    if (!result) throw new Error('Download failed');
    return result.uri;
  },

  async shareFile(filePath: string): Promise<void> {
    const isAvailable = await Sharing.isAvailableAsync();
    
    if (!isAvailable) {
      throw new Error('Sharing is not available on this device');
    }

    await Sharing.shareAsync(filePath);
  },

  async getFileInfo(filePath: string): Promise<FileSystem.FileInfo> {
    return await FileSystem.getInfoAsync(filePath);
  },

  async ensureDirectoryExists(directoryPath: string): Promise<void> {
    const info = await FileSystem.getInfoAsync(directoryPath);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(directoryPath, { intermediates: true });
    }
  },

  async listDirectory(directoryPath: string): Promise<string[]> {
    try {
      return await FileSystem.readDirectoryAsync(directoryPath);
    } catch (error) {
      console.error('Error listing directory:', error);
      return [];
    }
  },

  async copyFile(source: string, destination: string): Promise<void> {
    await FileSystem.copyAsync({ from: source, to: destination });
  },

  async moveFile(source: string, destination: string): Promise<void> {
    await FileSystem.moveAsync({ from: source, to: destination });
  },

  generateFilename(prefix: string, extension: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    return `${prefix}_${timestamp}_${random}.${extension}`;
  },

  getFormationDocumentsPath(): string {
    return `${this.documentDirectory}formation_documents/`;
  },

  async saveFormationDocument(
    content: string,
    documentType: string
  ): Promise<string> {
    const directory = this.getFormationDocumentsPath();
    await this.ensureDirectoryExists(directory);
    
    const filename = this.generateFilename(documentType, 'json');
    const filePath = `${directory}${filename}`;
    
    await this.writeFile(filePath, content);
    return filePath;
  },
};
