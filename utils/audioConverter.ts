/**
 * Converts raw PCM audio data to WAV format for browser playback
 * Gemini returns: audio/L16;codec=pcm;rate=24000 (16-bit PCM, 24kHz)
 */

export class AudioConverter {
  /**
   * Convert base64 PCM data to WAV format (matching working demo)
   * @param base64PCM - Base64 encoded PCM data from Gemini
   * @param sampleRate - Sample rate in Hz (default: 24000)
   * @param channels - Number of channels (default: 1 for mono)
   * @param bitDepth - Bit depth (default: 16)
   * @returns Base64 encoded WAV data URI
   */
  static pcmToWav(
    base64PCM: string, 
    sampleRate: number = 24000, 
    channels: number = 1, 
    bitDepth: number = 16
  ): string {
    try {
      console.log('🔄 Converting PCM to WAV format...');
      console.log(`📊 Specs: ${sampleRate}Hz, ${channels}ch, ${bitDepth}bit`);
      
      // Decode base64 PCM data exactly like working demo
      const byteCharacters = atob(base64PCM);
      const pcmData = new ArrayBuffer(byteCharacters.length);
      const pcmView = new Uint8Array(pcmData);
      
      for (let i = 0; i < byteCharacters.length; i++) {
        pcmView[i] = byteCharacters.charCodeAt(i);
      }
      
      console.log(`📏 PCM data length: ${pcmData.byteLength} bytes`);
      
      // Create WAV file with header (matching working demo exactly)
      const wavData = this.createWavFile(pcmData, sampleRate, channels, bitDepth);
      
      // Convert to base64 for data URI
      const wavBase64 = this.arrayBufferToBase64(wavData);
      
      console.log('✅ PCM to WAV conversion successful');
      console.log(`📦 WAV file size: ${wavData.byteLength} bytes`);
      
      return `data:audio/wav;base64,${wavBase64}`;
      
    } catch (error) {
      console.error('❌ PCM to WAV conversion failed:', error);
      throw error;
    }
  }

  /**
   * Create WAV file with proper header (based on working demo)
   */
  private static createWavFile(pcmData: ArrayBuffer, sampleRate: number, channels: number, bitsPerSample: number): ArrayBuffer {
    const length = pcmData.byteLength;
    const buffer = new ArrayBuffer(44 + length);
    const view = new DataView(buffer);
    
    // Helper function to write strings
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };
    
    // WAV file header (exactly like working demo)
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + length, true);  // File size - 8 (matches working demo)
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);  // PCM format
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channels * bitsPerSample / 8, true);  // Byte rate
    view.setUint16(32, channels * bitsPerSample / 8, true);  // Block align
    view.setUint16(34, bitsPerSample, true);
    writeString(36, 'data');
    view.setUint32(40, length, true);
    
    // Copy PCM data
    const pcmView = new Uint8Array(pcmData);
    const wavView = new Uint8Array(buffer);
    wavView.set(pcmView, 44);
    
    return buffer;
  }
  
  /**
   * Create Blob for browser compatibility (like working demo)
   */
  static pcmToBlob(base64PCM: string): Blob {
    const byteCharacters = atob(base64PCM);
    const pcmData = new ArrayBuffer(byteCharacters.length);
    const pcmView = new Uint8Array(pcmData);
    
    for (let i = 0; i < byteCharacters.length; i++) {
      pcmView[i] = byteCharacters.charCodeAt(i);
    }
    
    // Create proper WAV file with header for better compatibility (24kHz, mono, 16-bit)
    const wavData = this.createWavFile(pcmData, 24000, 1, 16);
    return new Blob([wavData], { type: 'audio/wav' });
  }
  
  /**
   * Convert ArrayBuffer to base64 string
   */
  private static arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binaryString = '';
    
    for (let i = 0; i < bytes.length; i++) {
      binaryString += String.fromCharCode(bytes[i]);
    }
    
    return btoa(binaryString);
  }
  
  /**
   * Extract audio parameters from Gemini MIME type
   * Example: "audio/L16;codec=pcm;rate=24000"
   */
  static parseGeminiAudioFormat(mimeType: string): {
    sampleRate: number;
    channels: number;
    bitDepth: number;
  } {
    const rateMatch = mimeType.match(/rate=(\d+)/);
    const sampleRate = rateMatch ? parseInt(rateMatch[1]) : 24000;
    
    // L16 = 16-bit linear PCM, typically mono for TTS
    return {
      sampleRate,
      channels: 1, // Gemini TTS is mono
      bitDepth: 16  // L16 = 16-bit
    };
  }
}