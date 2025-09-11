import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import { useCookingStore } from '@/store/cookingStore';

/**
 * Debug utility to save cached audio files as MP3s for manual testing
 * Works on both native and web platforms
 */
class AudioDebugger {
  private debugDir: string;

  constructor() {
    // Create debug directory in project documents
    this.debugDir = `${FileSystem.documentDirectory}audio_debug/`;
  }

  /**
   * Initialize debug directory (native only)
   */
  private async ensureDebugDir(): Promise<void> {
    if (Platform.OS === 'web') {
      console.log('🌐 Web mode: Skipping directory creation');
      return;
    }

    const dirInfo = await FileSystem.getInfoAsync(this.debugDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(this.debugDir, { intermediates: true });
      console.log('📁 Created audio debug directory:', this.debugDir);
    }
  }

  /**
   * Download file in browser (web only)
   */
  private downloadInBrowser(base64Data: string, filename: string, mimeType: string = 'audio/wav'): void {
    try {
      // Convert base64 to blob
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });
      
      // Create download link
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename}.wav`;
      
      // Use user interaction to trigger download
      link.style.display = 'none';
      document.body.appendChild(link);
      
      // Add click event listener
      link.addEventListener('click', () => {
        console.log(`💾 Browser download triggered: ${filename}.wav`);
        console.log(`📏 File size: ${base64Data.length} base64 chars (~${Math.round(base64Data.length * 0.75 / 1024)}KB)`);
        
        // Clean up after a short delay
        setTimeout(() => {
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }, 100);
      });
      
      // Trigger the download
      link.click();
      
    } catch (error) {
      console.error('❌ Browser download error:', error);
    }
  }

  /**
   * Convert base64 data URI to just the base64 string
   */
  private extractBase64FromDataUri(dataUri: string): string {
    // Remove "data:audio/mp3;base64," prefix
    const base64Match = dataUri.match(/^data:audio\/mp3;base64,(.+)$/);
    if (!base64Match) {
      throw new Error('Invalid data URI format');
    }
    return base64Match[1];
  }

  /**
   * Save a single audio file from stepAudioCache
   */
  async saveAudioFile(stepId: string): Promise<string | null> {
    try {
      const { stepAudioCache, getStepAudio } = useCookingStore.getState();
      const audioData = getStepAudio(stepId);

      if (!audioData) {
        console.warn(`⚠️ No audio data found for step: ${stepId}`);
        return null;
      }

      // Extract base64 from data URI
      const base64Audio = this.extractBase64FromDataUri(audioData);
      
      // Create filename with timestamp for uniqueness
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `step_${stepId}_${timestamp}`;

      if (Platform.OS === 'web') {
        this.downloadInBrowser(base64Audio, filename, 'audio/wav');
        return `browser_download:${filename}.wav`;
      } else {
        await this.ensureDebugDir();
        const filePath = `${this.debugDir}${filename}.mp3`;

        // Write the base64 data as binary MP3 file
        await FileSystem.writeAsStringAsync(filePath, base64Audio, {
          encoding: FileSystem.EncodingType.Base64,
        });

        console.log(`🎵 Audio file saved: ${filePath}`);
        console.log(`📏 File size: ${base64Audio.length} base64 chars (~${Math.round(base64Audio.length * 0.75 / 1024)}KB)`);
        
        return filePath;
      }
    } catch (error) {
      console.error('❌ Error saving audio file:', error);
      return null;
    }
  }

  /**
   * Save all cached audio files
   */
  async saveAllCachedAudio(): Promise<string[]> {
    try {
      await this.ensureDebugDir();

      const { stepAudioCache } = useCookingStore.getState();
      const stepIds = Object.keys(stepAudioCache);

      if (stepIds.length === 0) {
        console.log('📭 No audio files in cache to save');
        return [];
      }

      console.log(`🔄 Saving ${stepIds.length} cached audio files...`);
      
      const savedPaths: string[] = [];
      
      for (const stepId of stepIds) {
        const filePath = await this.saveAudioFile(stepId);
        if (filePath) {
          savedPaths.push(filePath);
        }
      }

      console.log(`✅ Successfully saved ${savedPaths.length} audio files`);
      console.log('📂 Debug directory:', this.debugDir);
      
      return savedPaths;
    } catch (error) {
      console.error('❌ Error saving cached audio:', error);
      return [];
    }
  }

  /**
   * Save a single audio file with custom base64 data (for testing)
   */
  async saveCustomAudio(base64Data: string, filename: string): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        this.downloadInBrowser(base64Data, filename, 'audio/wav');
        return `browser_download:${filename}.wav`;
      } else {
        await this.ensureDebugDir();
        
        const filePath = `${this.debugDir}${filename}.mp3`;
        
        // Write the base64 data as binary MP3 file
        await FileSystem.writeAsStringAsync(filePath, base64Data, {
          encoding: FileSystem.EncodingType.Base64,
        });

        console.log(`🎵 Custom audio file saved: ${filePath}`);
        console.log(`📏 File size: ${base64Data.length} base64 chars (~${Math.round(base64Data.length * 0.75 / 1024)}KB)`);
        
        return filePath;
      }
    } catch (error) {
      console.error('❌ Error saving custom audio file:', error);
      return null;
    }
  }

  /**
   * Clear all debug audio files
   */
  async clearDebugFiles(): Promise<void> {
    try {
      const dirInfo = await FileSystem.getInfoAsync(this.debugDir);
      if (dirInfo.exists) {
        await FileSystem.deleteAsync(this.debugDir);
        console.log('🗑️ Cleared audio debug directory');
      }
    } catch (error) {
      console.error('❌ Error clearing debug files:', error);
    }
  }

  /**
   * List all debug files with their info
   */
  async listDebugFiles(): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        console.log('🌐 Web mode: Files are downloaded to your Downloads folder');
        return;
      }

      const dirInfo = await FileSystem.getInfoAsync(this.debugDir);
      if (!dirInfo.exists) {
        console.log('📭 No debug directory found');
        return;
      }

      const files = await FileSystem.readDirectoryAsync(this.debugDir);
      
      if (files.length === 0) {
        console.log('📭 No debug files found');
        return;
      }

      console.log(`📂 Found ${files.length} debug audio files:`);
      
      for (const file of files) {
        const filePath = `${this.debugDir}${file}`;
        const fileInfo = await FileSystem.getInfoAsync(filePath);
        
        if (fileInfo.exists && !fileInfo.isDirectory) {
          const sizeKB = Math.round((fileInfo.size || 0) / 1024);
          console.log(`  🎵 ${file} (${sizeKB}KB) - ${filePath}`);
        }
      }
    } catch (error) {
      console.error('❌ Error listing debug files:', error);
    }
  }
}

// Export singleton instance
export default new AudioDebugger();

// Export convenience functions for global use
export const saveStepAudio = (stepId: string) => new AudioDebugger().saveAudioFile(stepId);
export const saveAllAudio = () => new AudioDebugger().saveAllCachedAudio();
export const listAudioFiles = () => new AudioDebugger().listDebugFiles();
export const clearAudioFiles = () => new AudioDebugger().clearDebugFiles();