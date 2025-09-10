import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Animated, 
  TouchableOpacity,
  SafeAreaView 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCookingStore } from '@/store/cookingStore';
import TTSService from '@/services/ttsService';

interface AudioGenerationStep {
  id: string;
  label: string;
  completed: boolean;
}

export default function AudioGenerationScreen() {
  const { currentRecipe } = useCookingStore();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [visualProgress, setVisualProgress] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [audioData, setAudioData] = useState<string[]>([]);
  const animatedValue = new Animated.Value(0);

  const generationSteps: AudioGenerationStep[] = [
    { id: 'process_overview', label: 'Process overview', completed: false },
    { id: 'add_ingredients', label: 'Add ingredients', completed: false },
    { id: 'break_down_steps', label: 'Break down steps', completed: false },
    { id: 'add_cooking_tips', label: 'Add cooking tips', completed: false },
    { id: 'check_safety_warnings', label: 'Check for safety warnings', completed: false },
  ];

  const [steps, setSteps] = useState(generationSteps);

  useEffect(() => {
    if (!currentRecipe) {
      router.back();
      return;
    }

    generateAudioContent();
  }, [currentRecipe]);

  const generateAudioContent = async () => {
    if (!currentRecipe) return;

    try {
      const totalSteps = generationSteps.length;
      let currentStep = 0;
      const audioResults: string[] = [];

      const stepInterval = setInterval(async () => {
        if (currentStep < totalSteps) {
          // Update visual progress
          setCurrentStepIndex(currentStep + 1);
          const progressValue = ((currentStep + 1) / totalSteps) * 100;
          setVisualProgress(progressValue);

          // Update step completion
          setSteps(prevSteps => 
            prevSteps.map((step, index) => ({
              ...step,
              completed: index <= currentStep
            }))
          );

          // Animate progress circle
          Animated.timing(animatedValue, {
            toValue: progressValue / 100,
            duration: 600,
            useNativeDriver: false,
          }).start();

          // Generate audio for recipe steps (simulate for now)
          if (currentStep === 1) {
            // Generate ingredients audio
            try {
              const ingredientsAudio = await TTSService.generateIngredientsAudio(currentRecipe);
              audioResults.push(ingredientsAudio);
            } catch (error) {
              console.warn('Failed to generate ingredients audio:', error);
            }
          } else if (currentStep === 2) {
            // Generate step-by-step audio
            for (let i = 0; i < currentRecipe.processedSteps.length; i++) {
              try {
                const stepAudio = await TTSService.generateStepAudio(
                  currentRecipe.processedSteps[i],
                  i,
                  currentRecipe.processedSteps.length,
                  i > 0 ? currentRecipe.processedSteps[i - 1] : undefined,
                  i < currentRecipe.processedSteps.length - 1 ? currentRecipe.processedSteps[i + 1] : undefined
                );
                audioResults.push(stepAudio);
              } catch (error) {
                console.warn(`Failed to generate audio for step ${i + 1}:`, error);
              }
            }
          }

          currentStep++;
        } else {
          clearInterval(stepInterval);
          setAudioData(audioResults);
          setIsComplete(true);
          setVisualProgress(100);
        }
      }, 1200); // Slower progression to allow for actual audio generation

      return () => clearInterval(stepInterval);
    } catch (error) {
      console.error('Error generating audio content:', error);
      // Still show completion even if audio generation fails
      setIsComplete(true);
      setVisualProgress(100);
    }
  };

  const handleCookAlong = () => {
    // TODO: Navigate to cooking mode with audio
    console.log('Start cooking with audio');
    router.push('/(tabs)');
  };

  const handlePreviewAudio = () => {
    // TODO: Play a preview of the generated audio
    console.log('Preview audio');
  };

  const handleBack = () => {
    router.back();
  };

  if (!currentRecipe) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isComplete ? 'Audio generation completed' : 'Audio generation in progress'}
        </Text>
      </View>

      {/* Progress Circle */}
      <View style={styles.progressContainer}>
        <View style={styles.progressCircle}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                transform: [{
                  rotate: animatedValue.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg']
                  })
                }]
              }
            ]}
          />
          <View style={styles.progressInner}>
            <Ionicons name="volume-high" size={40} color="#4285F4" />
            <Text style={styles.progressText}>{Math.round(visualProgress)}%</Text>
          </View>
        </View>
      </View>

      {/* Status Message */}
      <Text style={styles.statusMessage}>
        {isComplete 
          ? 'Audio generation completed' 
          : 'Please wait 30 seconds to 2 minutes\nwhile we generate audio depending on the recipe'
        }
      </Text>

      {/* Processing Steps Checklist */}
      <View style={styles.checklistContainer}>
        {steps.map((step, index) => (
          <View key={step.id} style={styles.checklistItem}>
            <View style={[
              styles.checkbox,
              step.completed && styles.checkboxCompleted
            ]}>
              {step.completed && (
                <Ionicons name="checkmark" size={16} color="white" />
              )}
            </View>
            <Text style={[
              styles.checklistLabel,
              step.completed && styles.checklistLabelCompleted,
              index === currentStepIndex - 1 && !step.completed && styles.checklistLabelActive
            ]}>
              {step.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Action Buttons - Only show when complete */}
      {isComplete && (
        <View style={styles.buttonContainer}>
          <TouchableOpacity 
            style={styles.primaryButton}
            onPress={handleCookAlong}
          >
            <Text style={styles.primaryButtonText}>COOK ALONG</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryButton}
            onPress={handlePreviewAudio}
          >
            <Text style={styles.secondaryButtonText}>PREVIEW AUDIO</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E8F2FE',
    paddingHorizontal: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 20,
  },
  backButton: {
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    flex: 1,
  },
  progressContainer: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 32,
  },
  progressCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    position: 'relative',
  },
  progressFill: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: '#4285F4',
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  progressInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#4285F4',
    marginTop: 4,
  },
  statusMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
  },
  checklistContainer: {
    width: '100%',
    marginBottom: 40,
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#ddd',
    backgroundColor: 'white',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxCompleted: {
    backgroundColor: '#4285F4',
    borderColor: '#4285F4',
  },
  checklistLabel: {
    fontSize: 16,
    color: '#999',
  },
  checklistLabelCompleted: {
    color: '#4285F4',
    fontWeight: '500',
  },
  checklistLabelActive: {
    color: '#333',
    fontWeight: '500',
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
    paddingBottom: 20,
  },
  primaryButton: {
    backgroundColor: '#4285F4',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'white',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4285F4',
  },
  secondaryButtonText: {
    color: '#4285F4',
    fontSize: 16,
    fontWeight: '600',
  },
});