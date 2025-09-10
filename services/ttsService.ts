// Types for TTS service (avoiding circular imports)
interface Recipe {
  id: string;
  title: string;
  ingredients: Ingredient[];
  processedSteps: RecipeStep[];
}

interface RecipeStep {
  id: string;
  instruction: string;
  hasTimer: boolean;
  timerDuration?: number;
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

class TTSService {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env.EXPO_PUBLIC_GEMINI_DEV_API_KEY || '';
    this.baseUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent`;
    
    if (!this.apiKey) {
      console.warn('⚠️ Gemini API key not found');
    } else {
      console.log('✅ Found Gemini API key for TTS');
    }
  }

  private createContextualAudio(
    currentStep: RecipeStep,
    stepIndex: number,
    totalSteps: number,
    previousStep?: RecipeStep,
    nextStep?: RecipeStep
  ): string {
    let script = '';

    // Introduction for first step
    if (stepIndex === 0) {
      script += "Let's start cooking! ";
    }

    // Reference previous step for context
    if (previousStep && stepIndex > 0) {
      script += "Now that we've completed the previous step, ";
    }

    // Current step instruction
    script += `Step ${stepIndex + 1}: ${currentStep.instruction}`;

    // Add safety warnings if present
    if (currentStep.safetyWarnings && currentStep.safetyWarnings.length > 0) {
      script += ` Important safety note: ${currentStep.safetyWarnings.join('. ')}.`;
    }

    // Add timer information
    if (currentStep.hasTimer && currentStep.timerDuration) {
      script += ` Set a timer for ${currentStep.timerDuration}.`;
    }

    // Preview next step for preparation
    if (nextStep && stepIndex < totalSteps - 1) {
      script += ` While you're doing this, you can prepare for the next step: ${nextStep.instruction.substring(0, 50)}...`;
    }

    // Conclusion for last step
    if (stepIndex === totalSteps - 1) {
      script += " And that completes your recipe! Enjoy your cooking!";
    }

    return script;
  }

  private createIngredientsAudio(recipe: Recipe): string {
    let script = `For this ${recipe.title}, you'll need the following ingredients: `;
    
    recipe.ingredients.forEach((ingredient: Ingredient, index: number) => {
      if (index === recipe.ingredients.length - 1) {
        script += `and ${ingredient.amount} ${ingredient.unit} of ${ingredient.name}.`;
      } else {
        script += `${ingredient.amount} ${ingredient.unit} of ${ingredient.name}, `;
      }
    });

    script += " Make sure you have everything ready before we start cooking.";
    return script;
  }

  async generateStepAudio(
    currentStep: RecipeStep,
    stepIndex: number,
    totalSteps: number,
    previousStep?: RecipeStep,
    nextStep?: RecipeStep
  ): Promise<string> {
    try {
      const text = this.createContextualAudio(
        currentStep,
        stepIndex,
        totalSteps,
        previousStep,
        nextStep
      );

      // Add voice instructions for Australian English female voice
      const promptWithVoice = `Please read this cooking instruction in a clear, friendly Australian English female voice at a slightly slower pace for clarity: "${text}"`;

      const request: GeminiTTSRequest = {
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
                voiceName: 'Kore' // Default female voice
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
        body: JSON.stringify(request)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini TTS API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data: GeminiTTSResponse = await response.json();
      
      if (!data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
        throw new Error('No audio data received from Gemini TTS');
      }

      return data.candidates[0].content.parts[0].inlineData.data;
    } catch (error) {
      console.error('Error generating step audio:', error);
      throw error;
    }
  }

  async generateIngredientsAudio(recipe: Recipe): Promise<string> {
    try {
      const text = this.createIngredientsAudio(recipe);

      // Add voice instructions for Australian English female voice
      const promptWithVoice = `Please read this ingredients list in a clear, friendly Australian English female voice at a slightly slower pace for clarity: "${text}"`;

      const request: GeminiTTSRequest = {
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
                voiceName: 'Kore' // Default female voice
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
        body: JSON.stringify(request)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini TTS API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data: GeminiTTSResponse = await response.json();
      
      if (!data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
        throw new Error('No audio data received from Gemini TTS');
      }

      return data.candidates[0].content.parts[0].inlineData.data;
    } catch (error) {
      console.error('Error generating ingredients audio:', error);
      throw error;
    }
  }

  // Convert base64 audio to playable URI
  convertToAudioUri(base64Audio: string): string {
    return `data:audio/mp3;base64,${base64Audio}`;
  }
}

export default new TTSService();