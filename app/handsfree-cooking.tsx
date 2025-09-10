import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Animated,
  Alert,
  Platform,
} from 'react-native';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCookingStore } from '@/store/cookingStore';
import TTSService from '@/services/ttsService';

type CookingPhase = 'overview' | 'ingredients' | 'cooking';

export default function HandsFreeCookingScreen() {
  const { currentRecipe } = useCookingStore();
  const [currentPhase, setCurrentPhase] = useState<CookingPhase>('overview');
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentAudio, setCurrentAudio] = useState<string | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  
  // Sound wave animation values
  const waveAnimations = useRef(Array.from({ length: 20 }, () => new Animated.Value(0.2))).current;

  useEffect(() => {
    if (!currentRecipe) {
      router.back();
      return;
    }
    
    // Start with overview audio only once
    if (!hasStarted) {
      setHasStarted(true);
      generateAndPlayOverview();
    }

    // Cleanup audio on unmount
    return () => {
      console.log('🧹 Cleanup: component unmounting');
    };
  }, [currentRecipe, hasStarted]);

  // Animate sound waves when playing
  useEffect(() => {
    if (isPlaying) {
      startWaveAnimation();
    } else {
      stopWaveAnimation();
    }
  }, [isPlaying]);

  const startWaveAnimation = () => {
    const animations = waveAnimations.map((anim, index) => 
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: Math.random() * 0.8 + 0.2,
            duration: 150 + Math.random() * 100,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 0.2,
            duration: 150 + Math.random() * 100,
            useNativeDriver: false,
          }),
        ]),
        { iterations: -1 }
      )
    );

    // Stagger the start times for a more natural wave effect
    animations.forEach((anim, index) => {
      setTimeout(() => anim.start(), index * 50);
    });
  };

  const stopWaveAnimation = () => {
    waveAnimations.forEach(anim => anim.stopAnimation());
    waveAnimations.forEach(anim => anim.setValue(0.2));
  };

  // SIMPLE APPROACH: Use native device speech instead of audio files
  const speakText = async (text: string) => {
    try {
      console.log('🎵 Using native device speech synthesis...');
      console.log('📝 Speaking text:', text.substring(0, 100) + '...');
      
      setIsPlaying(true);
      
      await Speech.speak(text, {
        language: 'en-US',
        pitch: 1.0,
        rate: 0.9, // Slightly slower for cooking instructions
        volume: 1.0,
        onDone: () => {
          console.log('🎵 Speech finished');
          setIsPlaying(false);
          setTimeout(() => {
            handleNext();
          }, 1000);
        },
        onError: (error) => {
          console.error('❌ Speech error:', error);
          setIsPlaying(false);
        }
      });
      
      console.log('✅ Speech started');
      
    } catch (error) {
      console.error('❌ Failed to speak text:', error);
      setIsPlaying(false);
      Alert.alert('Speech Error', 'Failed to speak text');
    }
  };


  const generateAndPlayOverview = async () => {
    if (!currentRecipe || isGeneratingAudio || isPlaying) return;
    
    try {
      setIsGeneratingAudio(true);
      console.log('🎵 Generating overview text...');
      
      // Generate text for speech instead of audio
      const overviewText = `Welcome to cooking ${currentRecipe.title}. 
        This recipe takes approximately ${currentRecipe.totalTime || 30} minutes and serves ${currentRecipe.servings || 'several'} people.
        Let's start by going through the ingredients you'll need.`;
      
      console.log('✅ Overview text ready, starting speech...');
      setIsGeneratingAudio(false);
      
      // Speak the text using native device speech
      await speakText(overviewText);
      
    } catch (error) {
      console.error('❌ Failed to generate overview audio:', error);
      setIsGeneratingAudio(false);
      
      // Show user-friendly error message
      if (error instanceof Error && error.message.includes('429')) {
        Alert.alert('Please Wait', 'Too many requests. The system is taking a short break to prevent overload. Please try again in a minute.');
      } else {
        Alert.alert('Audio Error', 'Failed to generate overview audio. Please try again.');
      }
    }
  };

  const generateAndPlayIngredients = async () => {
    if (!currentRecipe || isGeneratingAudio || isPlaying) return;
    
    try {
      setIsGeneratingAudio(true);
      console.log('🎵 Generating ingredients text...');
      
      // Generate text for ingredients  
      const ingredientsList = currentRecipe.ingredients
        .map((ing: any, index: number) => `${index + 1}. ${ing.amount} ${ing.unit || ''} ${ing.name}`)
        .join('. ');
      
      const ingredientsText = `Here are the ingredients you'll need: ${ingredientsList}. Make sure you have everything ready before we start cooking.`;
      
      console.log('✅ Ingredients text ready, starting speech...');
      setIsGeneratingAudio(false);
      
      // Speak the ingredients
      await speakText(ingredientsText);
      
    } catch (error) {
      console.error('❌ Failed to generate ingredients audio:', error);
      setIsGeneratingAudio(false);
      
      if (error instanceof Error && error.message.includes('429')) {
        Alert.alert('Please Wait', 'Audio generation is queued. This may take a moment to respect rate limits.');
      } else {
        Alert.alert('Audio Error', 'Failed to generate ingredients audio. Please try again.');
      }
    }
  };

  const generateAndPlayCurrentStep = async () => {
    if (!currentRecipe || isGeneratingAudio || isPlaying) return;
    
    const currentStep = currentRecipe.processedSteps[currentStepIndex];
    if (!currentStep) return;
    
    try {
      setIsGeneratingAudio(true);
      console.log(`🎵 Generating text for step ${currentStepIndex + 1}...`);
      
      // Generate text for current step
      const stepNumber = currentStepIndex + 1;
      const totalSteps = currentRecipe.processedSteps.length;
      const stepText = `Step ${stepNumber} of ${totalSteps}. ${currentStep.instruction}. ${currentStep.estimatedTime ? `This should take about ${currentStep.estimatedTime} minutes.` : ''}`;
      
      console.log(`✅ Step ${currentStepIndex + 1} text ready, starting speech...`);
      setIsGeneratingAudio(false);
      
      // Speak the step
      await speakText(stepText);
      
    } catch (error) {
      console.error(`❌ Failed to generate step ${currentStepIndex + 1} audio:`, error);
      setIsGeneratingAudio(false);
      
      if (error instanceof Error && error.message.includes('429')) {
        Alert.alert('Please Wait', 'Audio generation is queued. This may take a moment due to rate limits.');
      } else {
        Alert.alert('Audio Error', `Failed to generate audio for step ${currentStepIndex + 1}. Please try again.`);
      }
    }
  };


  const handleNext = () => {
    console.log('Next command received');
    
    if (currentPhase === 'overview') {
      setCurrentPhase('ingredients');
      generateAndPlayIngredients();
    } else if (currentPhase === 'ingredients') {
      setCurrentPhase('cooking');
      generateAndPlayCurrentStep();
    } else if (currentPhase === 'cooking') {
      if (currentStepIndex < currentRecipe!.processedSteps.length - 1) {
        setCurrentStepIndex(currentStepIndex + 1);
        generateAndPlayCurrentStep();
      } else {
        // Recipe complete
        Alert.alert('Cooking Complete!', 'Congratulations! You\'ve finished cooking. Enjoy your delicious meal!', [
          { text: 'Done', onPress: () => router.push('/(tabs)') }
        ]);
      }
    }
  };

  const handlePause = async () => {
    if (isPlaying) {
      Speech.stop();
      setIsPlaying(false);
      console.log('🎵 Speech stopped');
    }
  };

  const handleBack = () => {
    router.back();
  };


  if (!currentRecipe) {
    return null;
  }

  const getCurrentPhaseTitle = () => {
    switch (currentPhase) {
      case 'overview':
        return currentRecipe.title;
      case 'ingredients':
        return 'Ingredients List';
      case 'cooking':
        return `Step ${currentStepIndex + 1} of ${currentRecipe.processedSteps.length}`;
      default:
        return currentRecipe.title;
    }
  };

  const getCurrentContent = () => {
    switch (currentPhase) {
      case 'overview':
        return `Welcome! Let's cook ${currentRecipe.title}`;
      case 'ingredients':
        return 'Going through ingredients...';
      case 'cooking':
        return currentRecipe.processedSteps[currentStepIndex]?.instruction || '';
      default:
        return '';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hands-Free Cooking</Text>
      </View>

      {/* Recipe Title */}
      <Text style={styles.recipeTitle}>{getCurrentPhaseTitle()}</Text>

      {/* Sound Wave Visualization */}
      <View style={styles.soundWaveContainer}>
        {isGeneratingAudio ? (
          <View style={styles.generatingContainer}>
            <Ionicons name="volume-high" size={40} color="#4285F4" />
            <Text style={styles.generatingText}>Generating audio...</Text>
          </View>
        ) : (
          <View style={styles.waveContainer}>
            {waveAnimations.map((anim, index) => (
              <Animated.View
                key={index}
                style={[
                  styles.wave,
                  {
                    height: anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [4, 80],
                    }),
                    backgroundColor: isPlaying ? '#4285F4' : '#E0E0E0',
                  },
                ]}
              />
            ))}
          </View>
        )}
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <Text style={styles.progressText}>Progress: {Math.round(progress)}%</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
      </View>

      {/* Current Content */}
      <View style={styles.contentContainer}>
        <Text style={styles.contentText}>{getCurrentContent()}</Text>
      </View>

      {/* Voice Commands Help */}
      <View style={styles.commandsContainer}>
        <Text style={styles.commandsTitle}>Voice Commands:</Text>
        <Text style={styles.commandText}>Say "Next" to continue</Text>
        <Text style={styles.commandText}>Say "Pause" to pause</Text>
        <Text style={styles.commandText}>Say "Repeat" to replay</Text>
      </View>

      {/* Manual Controls (for testing) */}
      <View style={styles.controlsContainer}>
        <TouchableOpacity 
          style={[styles.controlButton, styles.pauseButton]}
          onPress={handlePause}
          disabled={!isPlaying}
        >
          <Ionicons name="pause" size={20} color="white" />
          <Text style={styles.controlButtonText}>Pause</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.controlButton, styles.nextButton]}
          onPress={handleNext}
          disabled={isPlaying || isGeneratingAudio}
        >
          <Ionicons name="play-forward" size={20} color="white" />
          <Text style={styles.controlButtonText}>Next</Text>
        </TouchableOpacity>
      </View>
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
  recipeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
    textAlign: 'center',
    marginBottom: 30,
  },
  soundWaveContainer: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
  },
  generatingContainer: {
    alignItems: 'center',
  },
  generatingText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  waveContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 80,
    justifyContent: 'center',
  },
  wave: {
    width: 3,
    marginHorizontal: 1,
    borderRadius: 2,
    minHeight: 4,
  },
  progressContainer: {
    marginBottom: 30,
  },
  progressText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 8,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4285F4',
    borderRadius: 2,
  },
  contentContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 30,
    minHeight: 80,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  contentText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#1a1a1a',
    textAlign: 'center',
  },
  commandsContainer: {
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  commandsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1565C0',
    marginBottom: 8,
  },
  commandText: {
    fontSize: 14,
    color: '#1976D2',
    marginBottom: 4,
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  controlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 100,
    justifyContent: 'center',
  },
  pauseButton: {
    backgroundColor: '#FF9800',
  },
  nextButton: {
    backgroundColor: '#4CAF50',
  },
  controlButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
});