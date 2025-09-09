import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Timer interface for multiple simultaneous timers
interface Timer {
  id: string;
  duration: number; // in seconds
  remainingTime: number;
  stepContext: string;
  type: 'cooking' | 'resting' | 'preparation';
  isActive: boolean;
  startTime: number;
}

// Recipe structure
interface Recipe {
  id: string;
  title: string;
  originalText: string;
  processedSteps: RecipeStep[];
  ingredients: Ingredient[];
  totalTime?: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  servings?: number;
}

interface RecipeStep {
  id: string;
  instruction: string;
  subActions: string[];
  estimatedTime?: number;
  hasTimer: boolean;
  timerDuration?: number;
  safetyWarnings?: string[];
  conditionalBranches?: ConditionalBranch[];
}

interface ConditionalBranch {
  condition: string;
  options: string[];
  selectedOption?: string;
}

interface Ingredient {
  name: string;
  amount: string;
  unit: string;
  physicalState: 'raw' | 'prepared' | 'cooking' | 'complete';
  notes?: string;
}

// Voice interaction state
interface VoiceSession {
  isListening: boolean;
  isProcessingCommand: boolean;
  lastCommand: string;
  lastTranscription: string;
  interruptionReason?: 'emergency' | 'question' | 'clarification' | 'substitution' | 'conversion' | 'missed';
  interruptionContext?: any;
  wakePhraseDetected: boolean;
}

// Main cooking state interface
interface CookingState {
  // Recipe management
  currentRecipe?: Recipe;
  recipeStage: 'idle' | 'reviewing' | 'ingredients' | 'cooking' | 'complete';
  
  // Step tracking
  currentStepIndex: number;
  currentSubActionIndex: number;
  completedSteps: string[];
  conditionalBranches: Record<string, string>; // stepId -> selectedOption
  
  // Timer management
  timers: Timer[];
  activeTimerCount: number;
  
  // Voice & interaction
  voiceSession: VoiceSession;
  isAppPaused: boolean;
  emergencyMode: boolean;
  
  // UI state
  showCamera: boolean;
  isProcessingImage: boolean;
  lastProcessingError?: string;
  
  // Actions
  setRecipe: (recipe: Recipe) => void;
  setRecipeStage: (stage: CookingState['recipeStage']) => void;
  
  // Step navigation
  nextStep: () => void;
  previousStep: () => void;
  nextSubAction: () => void;
  markStepComplete: (stepId: string) => void;
  setConditionalBranch: (stepId: string, selectedOption: string) => void;
  
  // Timer management
  addTimer: (timer: Omit<Timer, 'id'>) => string;
  removeTimer: (timerId: string) => void;
  updateTimer: (timerId: string, updates: Partial<Timer>) => void;
  pauseAllTimers: () => void;
  resumeAllTimers: () => void;
  
  // Voice interaction
  setVoiceListening: (listening: boolean) => void;
  setLastCommand: (command: string) => void;
  handleInterruption: (reason: VoiceSession['interruptionReason'], context?: any) => void;
  clearInterruption: () => void;
  
  // Emergency handling
  triggerEmergency: () => void;
  clearEmergency: () => void;
  
  // App state
  pauseApp: () => void;
  resumeApp: () => void;
  showCameraView: () => void;
  hideCameraView: () => void;
  setProcessingImage: (processing: boolean) => void;
  setProcessingError: (error?: string) => void;
  
  // Session persistence
  saveSession: () => void;
  loadSession: () => void;
  clearSession: () => void;
}

export const useCookingStore = create<CookingState>()(
  persist(
    (set, get) => ({
      // Initial state
      recipeStage: 'idle',
      currentStepIndex: 0,
      currentSubActionIndex: 0,
      completedSteps: [],
      conditionalBranches: {},
      timers: [],
      activeTimerCount: 0,
      voiceSession: {
        isListening: false,
        isProcessingCommand: false,
        lastCommand: '',
        lastTranscription: '',
        wakePhraseDetected: false,
      },
      isAppPaused: false,
      emergencyMode: false,
      showCamera: false,
      isProcessingImage: false,

      // Recipe management
      setRecipe: (recipe) => set({ currentRecipe: recipe, recipeStage: 'reviewing' }),
      setRecipeStage: (stage) => set({ recipeStage: stage }),

      // Step navigation
      nextStep: () => set((state) => {
        const maxSteps = state.currentRecipe?.processedSteps.length || 0;
        if (state.currentStepIndex < maxSteps - 1) {
          return {
            currentStepIndex: state.currentStepIndex + 1,
            currentSubActionIndex: 0,
          };
        }
        return {};
      }),
      
      previousStep: () => set((state) => ({
        currentStepIndex: Math.max(0, state.currentStepIndex - 1),
        currentSubActionIndex: 0,
      })),
      
      nextSubAction: () => set((state) => {
        const currentStep = state.currentRecipe?.processedSteps[state.currentStepIndex];
        const maxSubActions = currentStep?.subActions.length || 0;
        if (state.currentSubActionIndex < maxSubActions - 1) {
          return { currentSubActionIndex: state.currentSubActionIndex + 1 };
        }
        return {};
      }),
      
      markStepComplete: (stepId) => set((state) => ({
        completedSteps: [...state.completedSteps, stepId],
      })),
      
      setConditionalBranch: (stepId, selectedOption) => set((state) => ({
        conditionalBranches: { ...state.conditionalBranches, [stepId]: selectedOption },
      })),

      // Timer management
      addTimer: (timerData) => {
        const timerId = `timer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const timer: Timer = {
          id: timerId,
          ...timerData,
          startTime: Date.now(),
        };
        
        set((state) => ({
          timers: [...state.timers, timer],
          activeTimerCount: state.activeTimerCount + (timer.isActive ? 1 : 0),
        }));
        
        return timerId;
      },
      
      removeTimer: (timerId) => set((state) => {
        const timerToRemove = state.timers.find(t => t.id === timerId);
        return {
          timers: state.timers.filter(t => t.id !== timerId),
          activeTimerCount: state.activeTimerCount - (timerToRemove?.isActive ? 1 : 0),
        };
      }),
      
      updateTimer: (timerId, updates) => set((state) => ({
        timers: state.timers.map(timer => 
          timer.id === timerId ? { ...timer, ...updates } : timer
        ),
      })),
      
      pauseAllTimers: () => set((state) => ({
        timers: state.timers.map(timer => ({ ...timer, isActive: false })),
        activeTimerCount: 0,
      })),
      
      resumeAllTimers: () => set((state) => ({
        timers: state.timers.map(timer => ({ ...timer, isActive: true })),
        activeTimerCount: state.timers.length,
      })),

      // Voice interaction
      setVoiceListening: (listening) => set((state) => ({
        voiceSession: { ...state.voiceSession, isListening: listening },
      })),
      
      setLastCommand: (command) => set((state) => ({
        voiceSession: { ...state.voiceSession, lastCommand: command },
      })),
      
      handleInterruption: (reason, context) => set((state) => ({
        voiceSession: {
          ...state.voiceSession,
          interruptionReason: reason,
          interruptionContext: context,
        },
        isAppPaused: reason === 'emergency',
        emergencyMode: reason === 'emergency',
      })),
      
      clearInterruption: () => set((state) => ({
        voiceSession: {
          ...state.voiceSession,
          interruptionReason: undefined,
          interruptionContext: undefined,
        },
      })),

      // Emergency handling
      triggerEmergency: () => set({
        emergencyMode: true,
        isAppPaused: true,
      }),
      
      clearEmergency: () => set({
        emergencyMode: false,
        isAppPaused: false,
      }),

      // App state management
      pauseApp: () => set({ isAppPaused: true }),
      resumeApp: () => set({ isAppPaused: false }),
      showCameraView: () => set({ showCamera: true }),
      hideCameraView: () => set({ showCamera: false }),
      setProcessingImage: (processing) => set({ isProcessingImage: processing }),
      setProcessingError: (error) => set({ lastProcessingError: error }),

      // Session management
      saveSession: () => {
        // This is handled automatically by the persist middleware
      },
      
      loadSession: () => {
        // This is handled automatically by the persist middleware
      },
      
      clearSession: () => set({
        currentRecipe: undefined,
        recipeStage: 'idle',
        currentStepIndex: 0,
        currentSubActionIndex: 0,
        completedSteps: [],
        conditionalBranches: {},
        timers: [],
        activeTimerCount: 0,
        isAppPaused: false,
        emergencyMode: false,
        showCamera: false,
        isProcessingImage: false,
        lastProcessingError: undefined,
      }),
    }),
    {
      name: 'cookalong-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist essential data, not UI state
      partialize: (state) => ({
        currentRecipe: state.currentRecipe,
        recipeStage: state.recipeStage,
        currentStepIndex: state.currentStepIndex,
        currentSubActionIndex: state.currentSubActionIndex,
        completedSteps: state.completedSteps,
        conditionalBranches: state.conditionalBranches,
        timers: state.timers,
        activeTimerCount: state.activeTimerCount,
      }),
    }
  )
);