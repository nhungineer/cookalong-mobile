// Types for TTS service (avoiding circular imports)
interface Recipe {
  id: string;
  title: string;
  ingredients: Ingredient[];
  processedSteps: RecipeStep[];
  totalTime?: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  servings?: number;
}

interface RecipeStep {
  id: string;
  instruction: string;
  hasTimer: boolean;
  timerDuration?: number;
  estimatedTime?: number;
  safetyWarnings?: string[];
}

interface Ingredient {
  name: string;
  amount: string;
  unit: string;
}

interface GeminiTTSRequest {
  contents: [{
    parts: [{
      text: string;
    }];
  }];
  generationConfig: {
    responseModalities: ['AUDIO'];
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: string;
        };
      };
    };
  };
}

interface GeminiTTSResponse {
  candidates: [{
    content: {
      parts: [{
        inlineData: {
          mimeType: string;
          data: string; // Base64 encoded audio
        };
      }];
    };
  }];
}

interface QueuedRequest {
  id: string;
  type: 'overview' | 'ingredients' | 'step';
  data: any; // Request-specific data
  resolve: (value: string) => void;
  reject: (error: Error) => void;
}

class TTSService {
  private apiKey: string;
  private baseUrl: string;
  private requestQueue: QueuedRequest[] = [];
  private isProcessingQueue: boolean = false;
  private lastRequestTime: number = 0;
  private readonly MIN_REQUEST_INTERVAL = 6500; // 6.5 seconds between requests

  constructor() {
    this.apiKey = process.env.EXPO_PUBLIC_GEMINI_DEV_API_KEY || '';
    this.baseUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent`;
    
    if (!this.apiKey) {
      console.warn('⚠️ Gemini API key not found');
    } else {
      console.log('✅ Found Gemini API key for TTS');
    }
  }

  private async processQueue() {
    if (this.isProcessingQueue || this.requestQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.requestQueue.length > 0) {
      const request = this.requestQueue.shift()!;
      
      try {
        // Ensure minimum time between requests
        const timeSinceLastRequest = Date.now() - this.lastRequestTime;
        if (timeSinceLastRequest < this.MIN_REQUEST_INTERVAL) {
          const waitTime = this.MIN_REQUEST_INTERVAL - timeSinceLastRequest;
          console.log(`⏱️ Waiting ${waitTime}ms before next TTS request`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }

        this.lastRequestTime = Date.now();
        const result = await this.makeActualRequest(request);
        request.resolve(result);
        
      } catch (error) {
        // Handle 429 errors with retry delay
        if (error instanceof Error && error.message.includes('429')) {
          const retryMatch = error.message.match(/"retryDelay":\s*"(\d+)s"/);
          if (retryMatch) {
            const retryDelay = parseInt(retryMatch[1]) * 1000;
            console.log(`🛑 Rate limited. Waiting ${retryDelay/1000}s before retry`);
            
            // Wait for the specified delay, then retry
            await new Promise(resolve => setTimeout(resolve, retryDelay));
            this.requestQueue.unshift(request); // Put request back at front of queue
            continue;
          }
        }
        
        request.reject(error as Error);
      }
    }

    this.isProcessingQueue = false;
  }

  private queueRequest(type: 'overview' | 'ingredients' | 'step', data?: any): Promise<string> {
    return new Promise((resolve, reject) => {
      const request: QueuedRequest = {
        id: `${type}-${Date.now()}`,
        type,
        data,
        resolve,
        reject
      };

      this.requestQueue.push(request);
      this.processQueue();
    });
  }

  private createContextualAudio(
    currentStep: RecipeStep,
    stepIndex: number,
    totalSteps: number,
    previousStep?: RecipeStep,
    nextStep?: RecipeStep
  ): string {
    let script = '';

    // Safety warnings BEFORE the step instruction (as per coaching script)
    if (currentStep.safetyWarnings && currentStep.safetyWarnings.length > 0) {
      script += `Before we start this step, important safety warning: ${currentStep.safetyWarnings.join('. ')}. `;
    }

    // Break down complex steps into atomic actions
    const instruction = currentStep.instruction;
    
    // Reference previous steps only when gap is more than 3 steps
    if (previousStep && stepIndex > 3) {
      script += `Remember the mixture we set aside in step ${stepIndex - 2}? `;
    }

    // Current step with coaching tone
    script += `${instruction}`;

    // Add timer information with clear instruction
    if (currentStep.hasTimer && currentStep.timerDuration) {
      const minutes = Math.floor(currentStep.timerDuration / 60);
      const seconds = currentStep.timerDuration % 60;
      if (minutes > 0) {
        script += ` Set a timer for ${minutes} minute${minutes > 1 ? 's' : ''}`;
        if (seconds > 0) script += ` and ${seconds} seconds`;
      } else {
        script += ` Set a timer for ${seconds} seconds`;
      }
      script += `.`;
    }

    // Pause instruction for steps that take more than a minute
    if (currentStep.estimatedTime && currentStep.estimatedTime > 60) {
      script += ` When you're done, just say 'Next' and I'll be back.`;
    }

    // Conclusion for last step
    if (stepIndex === totalSteps - 1) {
      script += " And that completes your recipe! Enjoy your delicious meal!";
    }

    return script;
  }

  // Create overview audio following the coaching script
  private createOverviewAudio(recipe: Recipe): string {
    let script = `Welcome to ${recipe.title}! Let me give you a quick overview. `;
    
    // Total time and skill level
    const totalTime = recipe.totalTime ? `This recipe will take about ${Math.round(recipe.totalTime / 60)} minutes to complete. ` : '';
    script += totalTime;
    
    script += `The skill level required is ${recipe.difficulty}. `;
    
    // Additional guidance for intermediate/advanced
    if (recipe.difficulty === 'intermediate' || recipe.difficulty === 'advanced') {
      script += `Since this is ${recipe.difficulty} level, I'll give you specific guidance and tips to ensure success. `;
    }
    
    // High-level steps overview
    script += `Here's what we'll be doing: `;
    const keySteps = recipe.processedSteps.slice(0, 3).map(step => 
      step.instruction.split('.')[0]
    ).join(', then ');
    script += keySteps;
    
    if (recipe.processedSteps.length > 3) {
      script += `, and ${recipe.processedSteps.length - 3} more steps to finish. `;
    }
    
    script += ` Are you ready to start? Let's begin with the ingredients.`;
    
    return script;
  }

  private createIngredientsAudio(recipe: Recipe): string {
    let script = `Now let's go through your ingredients and equipment slowly. Make sure you have everything before we start cooking. `;
    
    recipe.ingredients.forEach((ingredient: Ingredient, index: number) => {
      script += `${ingredient.amount} ${ingredient.unit} of ${ingredient.name}. `;
      // Add natural pauses between ingredients
      if (index < recipe.ingredients.length - 1) {
        script += "... "; 
      }
    });
    
    script += " Have you got everything? If you're ready to proceed to the cooking method, just say 'Next' and I'll guide you through each step.";
    return script;
  }

  private async makeActualRequest(request: QueuedRequest): Promise<string> {
    console.log(`🎵 Making TTS request for ${request.type}`);
    
    let text: string;
    let promptWithVoice: string;

    // Generate text based on request type
    switch (request.type) {
      case 'overview':
        text = this.createOverviewAudio(request.data);
        promptWithVoice = `Act like a confident, directive cooking coach with a friendly manner. Read this recipe overview in a clear Australian English female voice: "${text}"`;
        break;
      case 'ingredients':
        text = this.createIngredientsAudio(request.data);
        promptWithVoice = `Act like a confident, directive cooking coach with a friendly manner. Read this ingredients list in a clear Australian English female voice: "${text}"`;
        break;
      case 'step':
        const { currentStep, stepIndex, totalSteps, previousStep, nextStep } = request.data;
        text = this.createContextualAudio(currentStep, stepIndex, totalSteps, previousStep, nextStep);
        promptWithVoice = `Act like a confident, directive cooking coach with a friendly manner. Read this in a clear Australian English female voice: "${text}"`;
        break;
      default:
        throw new Error(`Unknown request type: ${request.type}`);
    }

    const apiRequest: GeminiTTSRequest = {
      contents: [{
        parts: [{
          text: promptWithVoice
        }]
      }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: 'Kore'
            }
          }
        }
      }
    };

    const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.apiKey,
      },
      body: JSON.stringify(apiRequest)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini TTS API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data: GeminiTTSResponse = await response.json();
    
    if (!data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
      throw new Error('No audio data received from Gemini TTS');
    }

    const audioData = data.candidates[0].content.parts[0].inlineData;
    const mimeType = audioData.mimeType;
    const base64Audio = audioData.data;
    
    console.log('🎵 Audio data extracted successfully');
    console.log('📄 Original MIME type:', mimeType);
    console.log('📏 Base64 length:', base64Audio.length);
    
    // Check if it's PCM format that needs conversion
    if (mimeType.includes('audio/L16') || mimeType.includes('pcm')) {
      console.log('🔄 Converting PCM to WAV for browser playback...');
      const { AudioConverter } = await import('@/utils/audioConverter');
      const audioParams = AudioConverter.parseGeminiAudioFormat(mimeType);
      const wavDataUri = AudioConverter.pcmToWav(base64Audio, audioParams.sampleRate, audioParams.channels, audioParams.bitDepth);
      console.log('✅ PCM converted to WAV format');
      return wavDataUri;
    } else {
      // Return as-is for other formats
      return `data:${mimeType};base64,${base64Audio}`;
    }
  }

  async generateStepAudio(
    currentStep: RecipeStep,
    stepIndex: number,
    totalSteps: number,
    previousStep?: RecipeStep,
    nextStep?: RecipeStep
  ): Promise<string> {
    const requestData = {
      currentStep,
      stepIndex,
      totalSteps,
      previousStep,
      nextStep
    };

    return this.queueRequest('step', requestData);
  }

  async generateIngredientsAudio(recipe: Recipe): Promise<string> {
    return this.queueRequest('ingredients', recipe);
  }

  // Generate overview audio
  async generateOverviewAudio(recipe: Recipe): Promise<string> {
    return this.queueRequest('overview', recipe);
  }

  // Convert base64 audio to playable URI (no longer needed - data URI returned directly)
  convertToAudioUri(audioDataUri: string): string {
    // Input is already a complete data URI from makeActualRequest
    return audioDataUri;
  }
}

export default new TTSService();