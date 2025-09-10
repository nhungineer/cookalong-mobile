/**
 * Converts raw PCM audio data to WAV format for browser playback
 * Gemini returns: audio/L16;codec=pcm;rate=24000 (16-bit PCM, 24kHz)
 */

export class AudioConverter {
  /**
   * Convert base64 PCM data to WAV format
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
      
      // Decode base64 PCM data to binary
      const pcmData = this.base64ToArrayBuffer(base64PCM);
      const pcmLength = pcmData.byteLength;
      
      console.log(`📏 PCM data length: ${pcmLength} bytes`);
      
      // Calculate WAV file parameters
      const bytesPerSample = bitDepth / 8;
      const blockAlign = channels * bytesPerSample;
      const byteRate = sampleRate * blockAlign;
      const wavLength = pcmLength + 44; // PCM data + 44-byte WAV header
      
      // Create WAV file buffer
      const wavBuffer = new ArrayBuffer(wavLength);
      const view = new DataView(wavBuffer);
      
      let offset = 0;
      
      // WAV Header (44 bytes total)
      
      // RIFF chunk descriptor (12 bytes)
      this.writeString(view, offset, 'RIFF'); offset += 4;
      view.setUint32(offset, wavLength - 8, true); offset += 4; // File size - 8
      this.writeString(view, offset, 'WAVE'); offset += 4;
      
      // fmt subchunk (24 bytes)
      this.writeString(view, offset, 'fmt '); offset += 4;
      view.setUint32(offset, 16, true); offset += 4; // Subchunk size
      view.setUint16(offset, 1, true); offset += 2;  // Audio format (1 = PCM)
      view.setUint16(offset, channels, true); offset += 2;
      view.setUint32(offset, sampleRate, true); offset += 4;
      view.setUint32(offset, byteRate, true); offset += 4;
      view.setUint16(offset, blockAlign, true); offset += 2;
      view.setUint16(offset, bitDepth, true); offset += 2;
      
      // data subchunk (8 bytes + data)
      this.writeString(view, offset, 'data'); offset += 4;
      view.setUint32(offset, pcmLength, true); offset += 4;
      
      // Copy PCM data
      const wavView = new Uint8Array(wavBuffer);
      const pcmView = new Uint8Array(pcmData);
      wavView.set(pcmView, offset);
      
      // Convert to base64
      const wavBase64 = this.arrayBufferToBase64(wavBuffer);
      
      console.log('✅ PCM to WAV conversion successful');
      console.log(`📦 WAV file size: ${wavBuffer.byteLength} bytes`);
      
      return `data:audio/wav;base64,${wavBase64}`;
      
    } catch (error) {
      console.error('❌ PCM to WAV conversion failed:', error);
      throw error;
    }
  }
  
  /**
   * Write string to DataView at specified offset
   */
  private static writeString(view: DataView, offset: number, str: string): void {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }
  
  /**
   * Convert base64 string to ArrayBuffer
   */
  private static base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const length = binaryString.length;
    const bytes = new Uint8Array(length);
    
    for (let i = 0; i < length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    return bytes.buffer;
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