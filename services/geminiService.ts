import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import Constants from 'expo-constants';

// Access environment variables properly in Expo  
const isDevelopment = true; // For now, always use dev environment

// Try multiple methods to access the API key
const getApiKey = () => {
  // Method 1: Expo public environment variable (recommended)
  if (process.env.EXPO_PUBLIC_GEMINI_DEV_API_KEY) {
    console.log('✅ Found Gemini API key via EXPO_PUBLIC environment variable');
    return process.env.EXPO_PUBLIC_GEMINI_DEV_API_KEY;
  }
  
  // Method 2: Direct environment access
  if (process.env.GEMINI_DEV_API_KEY) {
    console.log('✅ Found Gemini API key via direct environment access');
    return process.env.GEMINI_DEV_API_KEY;
  }
  
  // Method 3: Expo Constants
  if (Constants.expoConfig?.extra?.GEMINI_DEV_API_KEY) {
    console.log('✅ Found Gemini API key via Expo Constants');
    return Constants.expoConfig.extra.GEMINI_DEV_API_KEY;
  }
  
  // Method 4: Check if it's available in manifest
  if (Constants.manifest?.extra?.GEMINI_DEV_API_KEY) {
    console.log('✅ Found Gemini API key via Expo Manifest');
    return Constants.manifest.extra.GEMINI_DEV_API_KEY;
  }
  
  // Method 5: Log available environment variables for debugging
  console.log('🔍 Available environment variables:', Object.keys(process.env).filter(key => key.includes('GEMINI')));
  console.warn('❌ Gemini API key not found in environment. Please check your environment variables.');
  return null;
};

const API_KEY = getApiKey();

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent';

interface GeminiResponse {
  candidates: Array<{
    content: {
      parts: Array<{
        text: string;
      }>;
    };
  }>;
}

interface RecipeAnalysis {
  isRecipe: boolean;
  title: string;
  ingredients: Array<{
    name: string;
    amount: string;
    unit: string;
  }>;
  steps: Array<{
    instruction: string;
    estimatedTime?: number;
    hasTimer: boolean;
    timerDuration?: number;
    safetyWarnings?: string[];
  }>;
  totalTime?: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  servings?: number;
  cuisine?: string;
  confidence: number;
  missingElements?: string[];
}

export class GeminiService {
  private static instance: GeminiService;
  
  public static getInstance(): GeminiService {
    if (!GeminiService.instance) {
      GeminiService.instance = new GeminiService();
    }
    return GeminiService.instance;
  }

  private constructor() {
    if (!API_KEY) {
      console.error('Gemini API key not found. Please check your environment variables.');
    }
  }

  /**
   * Convert image URI to base64 for Gemini API
   */
  private async imageToBase64(uri: string): Promise<string> {
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return base64;
    } catch (error) {
      console.error('Error converting image to base64:', error);
      throw new Error('Failed to process image file');
    }
  }

  /**
   * Extract and analyze recipe from image
   */
  async extractRecipeFromImage(imageUri: string): Promise<RecipeAnalysis> {
    if (!API_KEY) {
      throw new Error('Gemini API key not configured');
    }

    try {
      // Convert image to base64
      const base64Image = await this.imageToBase64(imageUri);
      
      const requestBody = {
        contents: [
          {
            parts: [
              {
                text: this.getRecipeExtractionPrompt()
              },
              {
                inline_data: {
                  mime_type: "image/jpeg",
                  data: base64Image
                }
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          topK: 32,
          topP: 1,
          maxOutputTokens: 4096,
        }
      };

      const response = await fetch(`${GEMINI_API_URL}?key=${API_KEY}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini API error:', errorText);
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
      }

      const data: GeminiResponse = await response.json();
      
      if (!data.candidates || data.candidates.length === 0) {
        throw new Error('No response from Gemini API');
      }

      const responseText = data.candidates[0].content.parts[0].text;
      return this.parseRecipeResponse(responseText);

    } catch (error) {
      console.error('Error extracting recipe:', error);
      throw error;
    }
  }

  /**
   * Generate the system prompt for recipe extraction
   */
  private getRecipeExtractionPrompt(): string {
    return `You are CookAlong, an expert recipe analysis AI. Analyze this image and extract recipe information.

CRITICAL REQUIREMENTS:
1. Only process images that contain actual recipes (printed or handwritten)
2. Return a JSON response in the exact format specified below
3. Focus on text extraction - ignore any photos/images within the recipe
4. For safety warnings, identify potential hazards (burns, cuts, hot oil, etc.)

If this is NOT a recipe image, return: {"isRecipe": false, "confidence": 0}

If this IS a recipe, extract and structure the information as JSON:

{
  "isRecipe": true,
  "title": "Recipe Name",
  "ingredients": [
    {
      "name": "ingredient name",
      "amount": "quantity",
      "unit": "measurement unit"
    }
  ],
  "steps": [
    {
      "instruction": "Clear, actionable step",
      "estimatedTime": 5,
      "hasTimer": true,
      "timerDuration": 300,
      "safetyWarnings": ["Warning about burns", "Watch for splattering"]
    }
  ],
  "totalTime": 45,
  "difficulty": "beginner",
  "servings": 4,
  "cuisine": "Italian",
  "confidence": 0.95,
  "missingElements": ["cooking temperature missing"]
}

STEP PROCESSING RULES:
- Break complex steps into clear, atomic actions
- Add timer duration in seconds for steps requiring waiting
- Identify safety hazards: burns, cuts, hot surfaces, splattering, sharp tools
- Estimate time for each step in minutes
- Mark hasTimer: true for steps that need timing (baking, resting, etc.)

SAFETY WARNINGS (include when relevant):
- "Hot surface - risk of burns"
- "Sharp knife - handle carefully" 
- "Hot oil may splatter"
- "Oven is hot - use oven mitts"
- "Steam may cause burns"

CONFIDENCE SCORING:
- 0.9-1.0: Complete recipe with all elements clear
- 0.7-0.9: Good recipe but some elements unclear/missing
- 0.5-0.7: Partial recipe or poor image quality
- Below 0.5: Not a usable recipe

Return ONLY the JSON response, no additional text.`;
  }

  /**
   * Parse the response from Gemini and convert to structured data
   */
  private parseRecipeResponse(responseText: string): RecipeAnalysis {
    try {
      // Clean the response text to extract JSON
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON found in response');
      }

      const parsedResponse = JSON.parse(jsonMatch[0]);
      
      // Validate required fields
      if (!parsedResponse.hasOwnProperty('isRecipe')) {
        throw new Error('Invalid response format: missing isRecipe field');
      }

      // If not a recipe, return early
      if (!parsedResponse.isRecipe) {
        return {
          isRecipe: false,
          title: '',
          ingredients: [],
          steps: [],
          difficulty: 'beginner',
          confidence: parsedResponse.confidence || 0,
        };
      }

      // Validate recipe data
      const recipe: RecipeAnalysis = {
        isRecipe: true,
        title: parsedResponse.title || 'Untitled Recipe',
        ingredients: this.validateIngredients(parsedResponse.ingredients || []),
        steps: this.validateSteps(parsedResponse.steps || []),
        totalTime: parsedResponse.totalTime,
        difficulty: this.validateDifficulty(parsedResponse.difficulty),
        servings: parsedResponse.servings,
        cuisine: parsedResponse.cuisine,
        confidence: Math.max(0, Math.min(1, parsedResponse.confidence || 0.5)),
        missingElements: parsedResponse.missingElements || [],
      };

      return recipe;

    } catch (error) {
      console.error('Error parsing recipe response:', error);
      throw new Error('Failed to parse recipe data from AI response');
    }
  }

  /**
   * Validate and structure ingredients
   */
  private validateIngredients(ingredients: any[]): RecipeAnalysis['ingredients'] {
    return ingredients.map((ingredient, index) => ({
      name: ingredient.name || `Ingredient ${index + 1}`,
      amount: ingredient.amount || '',
      unit: ingredient.unit || '',
    }));
  }

  /**
   * Validate and structure recipe steps
   */
  private validateSteps(steps: any[]): RecipeAnalysis['steps'] {
    return steps.map((step, index) => ({
      instruction: step.instruction || `Step ${index + 1}`,
      estimatedTime: step.estimatedTime,
      hasTimer: Boolean(step.hasTimer),
      timerDuration: step.timerDuration,
      safetyWarnings: Array.isArray(step.safetyWarnings) ? step.safetyWarnings : [],
    }));
  }

  /**
   * Validate difficulty level
   */
  private validateDifficulty(difficulty: string): 'beginner' | 'intermediate' | 'advanced' {
    const validDifficulties = ['beginner', 'intermediate', 'advanced'];
    return validDifficulties.includes(difficulty) ? difficulty as any : 'beginner';
  }

  /**
   * Check if multiple pages contain a coherent recipe
   */
  async validateRecipeCoherence(analyses: RecipeAnalysis[]): Promise<{
    isCoherent: boolean;
    recommendedAction: 'proceed' | 'ask_which_recipe' | 'ask_missing_pages';
    message: string;
  }> {
    if (analyses.length === 1) {
      const recipe = analyses[0];
      if (recipe.confidence < 0.7 || (recipe.missingElements && recipe.missingElements.length > 0)) {
        return {
          isCoherent: false,
          recommendedAction: 'ask_missing_pages',
          message: 'This recipe appears incomplete. Please check if there are additional pages.'
        };
      }
      return {
        isCoherent: true,
        recommendedAction: 'proceed',
        message: 'Recipe looks complete and ready to cook!'
      };
    }

    // Check for multiple different recipes
    const titles = analyses.map(a => a.title.toLowerCase());
    const uniqueTitles = new Set(titles);
    
    if (uniqueTitles.size > 1) {
      return {
        isCoherent: false,
        recommendedAction: 'ask_which_recipe',
        message: 'I detected multiple different recipes. Which one would you like to cook?'
      };
    }

    return {
      isCoherent: true,
      recommendedAction: 'proceed',
      message: 'Recipe pages look coherent and complete!'
    };
  }
}

export default GeminiService.getInstance();