/**
 * PHASE 1 TEST: Gemini Live API WebSocket Connection Test
 * Model: gemini-live-2.5-flash-preview (Half-Cascade)
 * 
 * This is a proof-of-concept to test:
 * 1. WebSocket connection to Live API
 * 2. Basic audio generation
 * 3. PCM to WAV conversion compatibility
 * 4. Browser audio playback
 */

import { AudioConverter } from '@/utils/audioConverter';

interface LiveAPIMessage {
  setupComplete?: boolean;
  serverContent?: {
    modelTurn?: {
      parts?: Array<{
        inlineData?: {
          mimeType: string;
          data: string;
        };
        text?: string;
      }>;
    };
  };
  error?: {
    code: number;
    message: string;
  };
}

export class LiveTtsTestService {
  private apiKey: string;
  private websocket: WebSocket | null = null;
  private isConnected: boolean = false;
  private messageHandlers: Array<(message: LiveAPIMessage) => void> = [];

  constructor() {
    // Use same API key as existing service
    this.apiKey = process.env.EXPO_PUBLIC_GEMINI_DEV_API_KEY || '';
    
    if (!this.apiKey) {
      console.warn('⚠️ Gemini API key not found for Live API test');
    } else {
      console.log('✅ Found Gemini API key for Live API test');
    }
  }

  /**
   * Test WebSocket connection to Live API
   */
  async testConnection(): Promise<boolean> {
    try {
      console.log('🔌 Testing WebSocket connection to Gemini Live API...');
      
      const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${this.apiKey}`;
      
      return new Promise((resolve, reject) => {
        this.websocket = new WebSocket(wsUrl);
        
        this.websocket.onopen = () => {
          console.log('✅ WebSocket connection established');
          this.isConnected = true;
          
          // Send initial setup message
          this.sendSetupMessage();
          resolve(true);
        };
        
        this.websocket.onerror = (error) => {
          console.error('❌ WebSocket connection error:', error);
          console.error('❌ Error details:', {
            type: error.type,
            target: error.target,
            timeStamp: error.timeStamp
          });
          this.isConnected = false;
          reject(error);
        };
        
        this.websocket.onclose = (event) => {
          console.log('🔌 WebSocket connection closed:', event.code, event.reason);
          console.log('🔍 Close event details:', {
            code: event.code,
            reason: event.reason,
            wasClean: event.wasClean
          });
          this.isConnected = false;
          
          // Provide specific error messages for common close codes
          if (event.code === 1007) {
            console.error('❌ 1007 Error: Invalid frame payload data - likely malformed setup message');
          } else if (event.code === 1000) {
            console.log('✅ Normal closure');
          }
        };
        
        this.websocket.onmessage = (event) => {
          this.handleMessage(event.data);
        };
        
        // Timeout after 10 seconds
        setTimeout(() => {
          if (!this.isConnected) {
            reject(new Error('WebSocket connection timeout'));
          }
        }, 10000);
      });
      
    } catch (error) {
      console.error('❌ Failed to create WebSocket connection:', error);
      return false;
    }
  }

  /**
   * Send initial setup configuration
   */
  private sendSetupMessage(): void {
    if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
      console.error('❌ Cannot send setup message: WebSocket not open');
      return;
    }

    const setupMessage = {
      setup: {
        model: "models/gemini-2.0-flash-exp", // Use the correct Live API model
        generationConfig: {
          responseModalities: ["AUDIO"], // Start with audio only to avoid conflicts
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: "Aoede" // Use a supported voice
              }
            }
          }
        },
        systemInstruction: {
          parts: [{
            text: "You are a confident cooking coach with a friendly manner."
          }]
        }
      }
    };

    console.log('📤 Sending setup message to Live API...');
    console.log('📋 Setup message:', JSON.stringify(setupMessage, null, 2));
    this.websocket.send(JSON.stringify(setupMessage));
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(data: string): void {
    try {
      const message: LiveAPIMessage = JSON.parse(data);
      console.log('📥 Received Live API message:', message);
      
      // Notify all handlers
      this.messageHandlers.forEach(handler => handler(message));
      
      if (message.setupComplete) {
        console.log('✅ Live API setup completed successfully');
      }
      
      if (message.error) {
        console.error('❌ Live API error:', message.error);
      }
      
      // Check for audio content
      if (message.serverContent?.modelTurn?.parts) {
        message.serverContent.modelTurn.parts.forEach(part => {
          if (part.inlineData?.mimeType?.includes('audio')) {
            console.log('🎵 Received audio from Live API');
            console.log('📄 MIME type:', part.inlineData.mimeType);
            console.log('📏 Data length:', part.inlineData.data.length);
            
            // Test conversion and playback
            this.testAudioConversion(part.inlineData.data, part.inlineData.mimeType);
          }
          
          if (part.text) {
            console.log('💬 Live API text response:', part.text);
          }
        });
      }
      
    } catch (error) {
      console.error('❌ Failed to parse Live API message:', error);
    }
  }

  /**
   * Test sending a simple text message to generate audio
   */
  async testSimpleAudioGeneration(): Promise<void> {
    if (!this.isConnected || !this.websocket) {
      throw new Error('Not connected to Live API');
    }

    const testMessage = {
      clientContent: {
        turns: [{
          role: "user",
          parts: [{
            text: "Say hello and welcome me to cooking with you in a friendly Australian accent."
          }]
        }],
        turnComplete: true
      }
    };

    console.log('📤 Sending test message for audio generation...');
    console.log('📋 Client message:', JSON.stringify(testMessage, null, 2));
    this.websocket.send(JSON.stringify(testMessage));
  }

  /**
   * Test PCM to WAV conversion with Live API output
   */
  private async testAudioConversion(base64PCM: string, mimeType: string): Promise<void> {
    try {
      console.log('🧪 Testing audio conversion with Live API output...');
      
      // Parse audio parameters from Live API
      const audioParams = AudioConverter.parseGeminiAudioFormat(mimeType);
      console.log('📊 Detected audio parameters:', audioParams);
      
      // Convert PCM to WAV
      const wavDataUri = AudioConverter.pcmToWav(
        base64PCM, 
        audioParams.sampleRate, 
        audioParams.channels, 
        audioParams.bitDepth
      );
      
      console.log('✅ PCM to WAV conversion successful for Live API');
      console.log('🎵 WAV data URI length:', wavDataUri.length);
      
      // Test browser playback
      await this.testBrowserPlayback(wavDataUri);
      
    } catch (error) {
      console.error('❌ Audio conversion test failed:', error);
    }
  }

  /**
   * Test audio playback in browser
   */
  private async testBrowserPlayback(wavDataUri: string): Promise<void> {
    try {
      console.log('🔊 Testing browser audio playback...');
      
      const audio = new Audio(wavDataUri);
      
      audio.oncanplay = () => {
        console.log('✅ Audio can be played in browser');
      };
      
      audio.onerror = (error) => {
        console.error('❌ Browser audio playback error:', error);
      };
      
      audio.onended = () => {
        console.log('🎵 Audio playback completed');
      };
      
      // Attempt to play
      const playPromise = audio.play();
      
      if (playPromise) {
        playPromise
          .then(() => {
            console.log('🎉 Live API audio playing successfully in browser!');
          })
          .catch(error => {
            console.error('❌ Audio play failed (likely autoplay restriction):', error);
            console.log('💡 Try clicking to trigger user interaction');
          });
      }
      
    } catch (error) {
      console.error('❌ Browser playback test failed:', error);
    }
  }

  /**
   * Add message handler for external monitoring
   */
  onMessage(handler: (message: LiveAPIMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  /**
   * Close WebSocket connection
   */
  disconnect(): void {
    if (this.websocket) {
      console.log('🔌 Closing Live API WebSocket connection...');
      this.websocket.close();
      this.websocket = null;
      this.isConnected = false;
    }
  }

  /**
   * Get connection status
   */
  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  /**
   * Run complete Phase 1 test sequence
   */
  async runPhase1Test(): Promise<void> {
    try {
      console.log('🚀 Starting Gemini Live API Phase 1 Test...');
      
      // Step 1: Test connection
      const connected = await this.testConnection();
      if (!connected) {
        throw new Error('Failed to establish WebSocket connection');
      }
      
      // Step 2: Wait for setup completion
      await this.waitForSetupComplete();
      
      // Step 3: Test audio generation
      await this.testSimpleAudioGeneration();
      
      console.log('✅ Phase 1 test sequence initiated successfully');
      console.log('🔍 Monitor console for audio conversion and playback results');
      
    } catch (error) {
      console.error('❌ Phase 1 test failed:', error);
      throw error;
    }
  }

  /**
   * Wait for setup completion
   */
  private waitForSetupComplete(): Promise<void> {
    return new Promise((resolve, reject) => {
      let setupReceived = false;
      
      const handler = (message: LiveAPIMessage) => {
        if (message.setupComplete) {
          setupReceived = true;
          resolve();
        }
        
        if (message.error) {
          reject(new Error(`Setup failed: ${message.error.message}`));
        }
      };
      
      this.onMessage(handler);
      
      // Timeout after 10 seconds
      setTimeout(() => {
        if (!setupReceived) {
          reject(new Error('Setup completion timeout'));
        }
      }, 10000);
    });
  }
}

// Export singleton for testing
export default new LiveTtsTestService();