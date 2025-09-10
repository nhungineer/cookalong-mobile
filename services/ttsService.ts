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

interface TTSRequest {
  text: string;
  voiceConfig: {
    languageCode: string;
    name: string;
    ssmlGender: 'FEMALE' | 'MALE';
  };
  audioConfig: {
    audioEncoding: 'MP3' | 'OGG_OPUS';
    speakingRate: number;
    pitch: number;
  };
}

interface TTSResponse {
  audioContent: string; // Base64 encoded audio
}

class TTSService {
  private apiKey: string;
  private baseUrl = 'https://texttospeech.googleapis.com/v1/text:synthesize';

  constructor() {
    this.apiKey = process.env.EXPO_PUBLIC_GOOGLE_CLOUD_TTS_API_KEY || '';
    if (!this.apiKey) {
      console.warn('⚠️ Google Cloud TTS API key not found');
    } else {
      console.log('✅ Found Google Cloud TTS API key');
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

      const request: TTSRequest = {
        text,
        voiceConfig: {
          languageCode: 'en-AU', // Australian English
          name: 'en-AU-Standard-A', // Female voice
          ssmlGender: 'FEMALE'
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: 0.9, // Slightly slower for clarity
          pitch: 0.0
        }
      };

      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request)
      });

      if (!response.ok) {
        throw new Error(`TTS API error: ${response.status} ${response.statusText}`);
      }

      const data: TTSResponse = await response.json();
      return data.audioContent;
    } catch (error) {
      console.error('Error generating step audio:', error);
      throw error;
    }
  }

  async generateIngredientsAudio(recipe: Recipe): Promise<string> {
    try {
      const text = this.createIngredientsAudio(recipe);

      const request: TTSRequest = {
        text,
        voiceConfig: {
          languageCode: 'en-AU',
          name: 'en-AU-Standard-A',
          ssmlGender: 'FEMALE'
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: 0.9,
          pitch: 0.0
        }
      };

      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request)
      });

      if (!response.ok) {
        throw new Error(`TTS API error: ${response.status} ${response.statusText}`);
      }

      const data: TTSResponse = await response.json();
      return data.audioContent;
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