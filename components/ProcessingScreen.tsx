import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCookingStore } from '@/store/cookingStore';

interface ProcessingStep {
  id: string;
  label: string;
  completed: boolean;
}

export default function ProcessingScreen() {
  const { currentRecipe, isProcessingImage } = useCookingStore();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [visualProgress, setVisualProgress] = useState(80); // Start at 80% for visual appeal
  const animatedValue = new Animated.Value(0);
  
  // Visual completion vs actual data completion are separate
  const isVisuallyComplete = visualProgress >= 100;
  const isDataReady = !isProcessingImage && currentRecipe;
  const isComplete = isVisuallyComplete && isDataReady;

  const processingSteps: ProcessingStep[] = [
    { id: 'content', label: 'Content check', completed: false },
    { id: 'extraction', label: 'Recipe extraction', completed: false },
    { id: 'completeness', label: 'Completeness check', completed: false },
    { id: 'coherence', label: 'Coherence check', completed: false },
  ];

  // Calculate steps completion based on visual progression
  const steps = processingSteps.map((step, index) => ({
    ...step,
    completed: index < currentStepIndex
  }));

  useEffect(() => {
    // Visual animation progression (independent of data processing)
    const stepDuration = 800;
    const totalSteps = processingSteps.length;

    const progressSteps = () => {
      let currentStep = 0;
      
      const stepInterval = setInterval(() => {
        if (currentStep < totalSteps) {
          setCurrentStepIndex(currentStep + 1);
          
          // Progress from 80% to 100%
          const progressValue = 80 + (currentStep + 1) * (20 / totalSteps);
          setVisualProgress(progressValue);
          
          // Animate circle
          Animated.timing(animatedValue, {
            toValue: (progressValue - 80) / 20,
            duration: stepDuration * 0.8,
            useNativeDriver: false,
          }).start();
          
          currentStep++;
        } else {
          clearInterval(stepInterval);
          setVisualProgress(100);
        }
      }, stepDuration);
    };

    // Start visual animation
    const startDelay = setTimeout(progressSteps, 300);
    
    return () => {
      clearTimeout(startDelay);
    };
  }, []);

  const handleReviewRecipe = () => {
    // Recipe should always be available when button is shown
    router.push('/recipeReview');
  };

  const handleStartCooking = () => {
    // Navigate to audio generation screen
    router.push('/audioGeneration');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>
          {isComplete ? 'Extraction completed' : 'Extracting recipe...'}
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
            <Ionicons name="document-text" size={40} color="#4285F4" />
            <Text style={styles.progressText}>{Math.round(visualProgress)}%</Text>
          </View>
        </View>
      </View>

      {/* Status Message */}
      <Text style={styles.statusMessage}>
        {isComplete 
          ? 'Extraction completed' 
          : isVisuallyComplete && !isDataReady
          ? 'Finalizing recipe data...' 
          : 'Hold on a second while I\'m processing\nyour photo'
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
              index === currentStepIndex && !step.completed && styles.checklistLabelActive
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
            onPress={handleReviewRecipe}
          >
            <Text style={styles.primaryButtonText}>REVIEW RECIPE</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryButton}
            onPress={handleStartCooking}
          >
            <Text style={styles.secondaryButtonText}>START COOKING</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E8F2FE',
    paddingTop: 80,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  header: {
    marginBottom: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#1a1a1a',
    textAlign: 'center',
  },
  progressContainer: {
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
    maxWidth: 300,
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