import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCookingStore } from '@/store/cookingStore';
import TTSService from '@/services/ttsService';

export default function CookingScreen() {
  const { currentRecipe } = useCookingStore();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [currentAudio, setCurrentAudio] = useState<string | null>(null);

  useEffect(() => {
    if (!currentRecipe) {
      router.back();
      return;
    }
    
    // Generate audio for the first step
    generateCurrentStepAudio();
  }, [currentRecipe]);

  const generateCurrentStepAudio = async () => {
    if (!currentRecipe || isGeneratingAudio) return;

    setIsGeneratingAudio(true);
    try {
      const currentStep = currentRecipe.processedSteps[currentStepIndex];
      const previousStep = currentStepIndex > 0 ? currentRecipe.processedSteps[currentStepIndex - 1] : undefined;
      const nextStep = currentStepIndex < currentRecipe.processedSteps.length - 1 
        ? currentRecipe.processedSteps[currentStepIndex + 1] 
        : undefined;

      const audioData = await TTSService.generateStepAudio(
        currentStep,
        currentStepIndex,
        currentRecipe.processedSteps.length,
        previousStep,
        nextStep
      );
      
      setCurrentAudio(audioData);
      console.log('Audio generated for step:', currentStepIndex + 1);
    } catch (error) {
      console.error('Failed to generate audio for current step:', error);
      Alert.alert(
        'Audio Generation Failed', 
        'Could not generate audio for this step. You can still follow the text instructions.'
      );
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleNextStep = () => {
    if (currentStepIndex < currentRecipe!.processedSteps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
      setCurrentAudio(null); // Clear previous audio
    }
  };

  const handlePreviousStep = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
      setCurrentAudio(null); // Clear previous audio
    }
  };

  const handleGenerateAudio = () => {
    generateCurrentStepAudio();
  };

  const handlePlayAudio = () => {
    if (currentAudio) {
      // TODO: Implement audio playback
      console.log('Playing audio for step:', currentStepIndex + 1);
      Alert.alert('Audio Ready', 'Audio has been generated and is ready to play.');
    }
  };

  const handleBack = () => {
    router.back();
  };

  if (!currentRecipe) {
    return null;
  }

  const currentStep = currentRecipe.processedSteps[currentStepIndex];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === currentRecipe.processedSteps.length - 1;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cooking: {currentRecipe.title}</Text>
      </View>

      {/* Step Progress */}
      <View style={styles.progressContainer}>
        <Text style={styles.stepCounter}>
          Step {currentStepIndex + 1} of {currentRecipe.processedSteps.length}
        </Text>
        <View style={styles.progressBar}>
          <View 
            style={[
              styles.progressFill, 
              { width: `${((currentStepIndex + 1) / currentRecipe.processedSteps.length) * 100}%` }
            ]} 
          />
        </View>
      </View>

      {/* Current Step */}
      <View style={styles.stepContainer}>
        <Text style={styles.stepInstruction}>
          {currentStep.instruction}
        </Text>

        {/* Safety Warnings */}
        {currentStep.safetyWarnings && currentStep.safetyWarnings.length > 0 && (
          <View style={styles.warningContainer}>
            <Ionicons name="warning" size={20} color="#FF6B35" />
            <View style={styles.warningTextContainer}>
              {currentStep.safetyWarnings.map((warning, index) => (
                <Text key={index} style={styles.warningText}>
                  {warning}
                </Text>
              ))}
            </View>
          </View>
        )}

        {/* Timer Display */}
        {currentStep.hasTimer && currentStep.timerDuration && (
          <View style={styles.timerContainer}>
            <Ionicons name="timer" size={20} color="#4285F4" />
            <Text style={styles.timerText}>
              Timer: {Math.floor(currentStep.timerDuration / 60)}:{(currentStep.timerDuration % 60).toString().padStart(2, '0')}
            </Text>
          </View>
        )}
      </View>

      {/* Audio Controls */}
      <View style={styles.audioContainer}>
        <Text style={styles.audioLabel}>Voice Guidance</Text>
        <View style={styles.audioControls}>
          {isGeneratingAudio ? (
            <View style={styles.generatingContainer}>
              <ActivityIndicator size="small" color="#4285F4" />
              <Text style={styles.generatingText}>Generating audio...</Text>
            </View>
          ) : currentAudio ? (
            <TouchableOpacity 
              style={styles.playButton}
              onPress={handlePlayAudio}
            >
              <Ionicons name="play" size={20} color="white" />
              <Text style={styles.playButtonText}>Play Audio</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={styles.generateButton}
              onPress={handleGenerateAudio}
            >
              <Ionicons name="volume-high" size={20} color="#4285F4" />
              <Text style={styles.generateButtonText}>Generate Audio</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Navigation Controls */}
      <View style={styles.navigationContainer}>
        <TouchableOpacity 
          style={[styles.navButton, isFirstStep && styles.navButtonDisabled]}
          onPress={handlePreviousStep}
          disabled={isFirstStep}
        >
          <Ionicons 
            name="chevron-back" 
            size={20} 
            color={isFirstStep ? "#ccc" : "#4285F4"} 
          />
          <Text style={[styles.navButtonText, isFirstStep && styles.navButtonTextDisabled]}>
            Previous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.navButton, isLastStep && styles.navButtonDisabled]}
          onPress={handleNextStep}
          disabled={isLastStep}
        >
          <Text style={[styles.navButtonText, isLastStep && styles.navButtonTextDisabled]}>
            Next
          </Text>
          <Ionicons 
            name="chevron-forward" 
            size={20} 
            color={isLastStep ? "#ccc" : "#4285F4"} 
          />
        </TouchableOpacity>
      </View>

      {/* Complete Cooking */}
      {isLastStep && (
        <TouchableOpacity 
          style={styles.completeButton}
          onPress={() => {
            Alert.alert('Cooking Complete!', 'Enjoy your delicious meal!', [
              { text: 'Done', onPress: () => router.push('/(tabs)') }
            ]);
          }}
        >
          <Text style={styles.completeButtonText}>Complete Cooking</Text>
          <Ionicons name="checkmark-circle" size={20} color="white" />
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFE',
    paddingHorizontal: 20,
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
    marginBottom: 24,
  },
  stepCounter: {
    fontSize: 16,
    fontWeight: '500',
    color: '#4285F4',
    marginBottom: 8,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E3F2FD',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4285F4',
    borderRadius: 2,
  },
  stepContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  stepInstruction: {
    fontSize: 18,
    lineHeight: 26,
    color: '#1a1a1a',
    fontWeight: '500',
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#FF6B35',
  },
  warningTextContainer: {
    flex: 1,
    marginLeft: 8,
  },
  warningText: {
    fontSize: 14,
    color: '#D84315',
    marginBottom: 4,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1565C0',
    marginLeft: 8,
  },
  audioContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  audioLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  audioControls: {
    alignItems: 'center',
  },
  generatingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  generatingText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  playButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  generateButtonText: {
    color: '#4285F4',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4285F4',
    minWidth: 100,
    justifyContent: 'center',
  },
  navButtonDisabled: {
    borderColor: '#ccc',
    backgroundColor: '#f5f5f5',
  },
  navButtonText: {
    color: '#4285F4',
    fontSize: 16,
    fontWeight: '500',
    marginHorizontal: 4,
  },
  navButtonTextDisabled: {
    color: '#ccc',
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 8,
    marginBottom: 20,
  },
  completeButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginRight: 8,
  },
});