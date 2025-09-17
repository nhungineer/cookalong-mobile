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
import { useAudioPlayer } from 'expo-audio';
import { Audio, InterruptionModeIOS, InterruptionModeAndroid } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { router, Redirect, useRootNavigationState } from 'expo-router';
import { useCookingStore } from '@/store/cookingStore';
import TTSService from '@/services/ttsService';
import AudioDebugger from '@/utils/audioDebug';
import LiveTtsTestService from '@/services/liveTtsTestService';

type CookingPhase = 'overview' | 'ingredients' | 'cooking';

export default function HandsFreeCookingScreen() {
  const { currentRecipe } = useCookingStore();
  
  // Wait for router to be ready before doing any navigation
  const rootState = useRootNavigationState();
  if (!rootState?.key) return null;
  
  // Declarative redirect if no recipe - prevents navigation mounting issues
  if (!currentRecipe) return <Redirect href="/(tabs)" />;
  const [currentPhase, setCurrentPhase] = useState<CookingPhase>('overview');
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentAudio, setCurrentAudio] = useState<string | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  // Create static player once - DO NOT recreate it
  const staticPlayer = useAudioPlayer(null);
  
  // Sound wave animation values
  const waveAnimations = useRef(Array.from({ length: 20 }, () => new Animated.Value(0.2))).current;

  useEffect(() => {
    // Start with overview audio only once
    if (!hasStarted) {
      setHasStarted(true);
      generateAndPlayOverview();
    }

    // Cleanup audio on unmount
    return () => {
      console.log('🧹 Cleanup: component unmounting');
    };
  }, [hasStarted]);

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

  // Configure iOS audio session for media playback
  const configureAudioSession = async () => {
    // Skip audio session configuration on web (native-only API)
    if (Platform.OS === 'web') {
      console.log('🌐 Skipping audio session config on web');
      return;
    }
    
    try {
      console.log('🎵 Configuring audio session for media playback...');
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        interruptionModeIOS: InterruptionModeIOS.DoNotMix,
        playsInSilentModeIOS: true, // This is key - play even when device is muted
        shouldDuckAndroid: true,
        interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
      });
      console.log('✅ Audio session configured successfully');
    } catch (error) {
      console.error('❌ Failed to configure audio session:', error);
    }
  };

  const playAudioFromBase64 = async (base64Audio: string) => {
    try {
      console.log('🔍 Base64 audio length:', base64Audio.length);
      console.log('🔍 Base64 starts with:', base64Audio.substring(0, 50));
      
      if (base64Audio.length < 1000) {
        throw new Error('Audio data too short - likely corrupted');
      }

      // Platform-specific audio playback
      if (Platform.OS === 'web') {
        // Web: Use HTML5 Audio API directly with data URI
        console.log('🌐 Using web audio playback...');
        await playAudioOnWeb(base64Audio);
      } else {
        // Mobile: Use file-based approach
        console.log('📱 Using mobile audio playback...');
        await playAudioOnMobile(base64Audio);
      }
    } catch (error) {
      console.error('❌ Failed to play audio:', error);
      setIsPlaying(false);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      Alert.alert('Playback Error', `Audio playback failed: ${errorMessage}`);
    }
  };

  const playAudioOnWeb = async (base64Audio: string) => {
    console.log('🎵 Creating HTML5 audio element...');
    
    // Create HTML5 audio element using window.Audio to avoid conflict with expo-av
    const audio = new (window as any).Audio();
    
    // Set up event handlers
    audio.onloadstart = () => console.log('🔄 Audio loading started...');
    audio.oncanplay = () => console.log('✅ Audio can play');
    audio.onplay = () => {
      console.log('▶️ Audio started playing');
      setIsPlaying(true);
    };
    audio.onended = () => {
      console.log('🏁 Audio finished playing');
      setIsPlaying(false);
    };
    audio.onerror = (e: any) => {
      console.error('❌ HTML5 audio error:', e);
      setIsPlaying(false);
    };

    // Use the data URI directly
    audio.src = base64Audio; // base64Audio already includes "data:audio/wav;base64,"
    
    console.log('🎵 Starting web audio playback...');
    await audio.play();
  };

  const playAudioOnMobile = async (base64Audio: string) => {
    try {
      // Configure audio session first (crucial for iOS)
      await configureAudioSession();
    
    // Remove data URI prefix for mobile file saving
    const cleanBase64 = base64Audio.replace(/^data:audio\/wav;base64,/, '');
    
    // Save base64 audio to app documents directory (more reliable than cache)
    const audioFileUri = `${FileSystem.documentDirectory}audio_${Date.now()}.wav`;
    
    console.log('🔊 Saving audio to file...');
    await FileSystem.writeAsStringAsync(audioFileUri, cleanBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Verify file was created
    const fileInfo = await FileSystem.getInfoAsync(audioFileUri);
    console.log('📁 File created:', fileInfo.exists, 'Size:', fileInfo.exists ? (fileInfo as any).size : 'N/A');
    
    if (!fileInfo.exists || (fileInfo.exists && (!('size' in fileInfo) || fileInfo.size < 1000))) {
      throw new Error('Audio file was not created properly or is too small');
    }
    
    console.log('🔊 Using static audio player (no recreation)...');

    // Use the static player - don't recreate it!
    console.log('🎵 Loading audio into static player...');
    
    // Load the audio file into the existing player
    await staticPlayer.replace({ uri: audioFileUri });
    
    // Wait for audio to load
    console.log('⏳ Waiting for audio to load...');
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Wait for player to have valid duration
    let attempts = 0;
    while (staticPlayer.duration === 0 && attempts < 10) {
      console.log(`⏳ Loading attempt ${attempts + 1}, duration: ${staticPlayer.duration}`);
      await new Promise(resolve => setTimeout(resolve, 500));
      attempts++;
    }

    // Verify player is ready
    console.log('🔍 Static player state before play:', {
      duration: staticPlayer.duration,
      currentTime: staticPlayer.currentTime,
      isLoaded: staticPlayer.duration > 0
    });

    if (staticPlayer.duration === 0) {
      throw new Error('Audio failed to load - duration is 0');
    }

    // Start playback with static player
    console.log('▶️ Starting playback with static player...');
    await staticPlayer.play();
      
      // Debug player state immediately after play()
      console.log('🔍 Player state right after play():', {
        playing: staticPlayer.playing,
        currentTime: staticPlayer.currentTime,
        duration: staticPlayer.duration,
        volume: staticPlayer.volume,
        muted: staticPlayer.muted
      });
      
      console.log('✅ Audio playback started');
      setIsPlaying(true);

      // Monitor playback completion with better logic
      const monitorPlayback = () => {
        console.log('🔍 Monitor check:', {
          playing: staticPlayer.playing,
          currentTime: staticPlayer.currentTime,
          duration: staticPlayer.duration,
          hasReachedEnd: staticPlayer.currentTime >= staticPlayer.duration - 0.1
        });

        // Only finish if we've actually reached the end of the audio
        if (staticPlayer.currentTime >= staticPlayer.duration - 0.1) {
          console.log('🎵 Audio playback finished (reached end)');
          setIsPlaying(false);
          
          // Clean up temp file
          FileSystem.deleteAsync(audioFileUri, { idempotent: true });
          
          setTimeout(() => {
            handleNext();
          }, 1000);
        } else if (staticPlayer.currentTime < staticPlayer.duration) {
          // Continue monitoring if we haven't reached the end
          setTimeout(monitorPlayback, 500);
        }
      };

      // Start monitoring after a longer delay to let playback actually start
      setTimeout(monitorPlayback, 2000);

    } catch (error: unknown) {
      console.error('❌ Failed to play audio:', error);
      setIsPlaying(false);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      Alert.alert('Playback Error', `Audio playback failed: ${errorMessage}`);
    }
  };

  const generateAndPlayOverview = async () => {
    if (!currentRecipe || isGeneratingAudio || isPlaying) return;
    
    try {
      setIsGeneratingAudio(true);
      console.log('🎵 Generating overview audio...');
      
      const overviewAudio = await TTSService.generateOverviewAudio(currentRecipe);
      setCurrentAudio(overviewAudio);
      
      // 🐛 DEBUG: Save audio file for manual testing
      console.log('💾 Debug: Saving overview audio file...');
      await AudioDebugger.saveCustomAudio(overviewAudio, `overview_${Date.now()}`);
      
      console.log('✅ Overview audio generated, starting playback...');
      setIsGeneratingAudio(false);
      
      // Play the actual audio
      await playAudioFromBase64(overviewAudio);
      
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
      console.log('🎵 Generating ingredients audio...');
      
      const ingredientsAudio = await TTSService.generateIngredientsAudio(currentRecipe);
      setCurrentAudio(ingredientsAudio);
      
      console.log('✅ Ingredients audio generated, starting playback...');
      setIsGeneratingAudio(false);
      
      // Play the actual audio
      await playAudioFromBase64(ingredientsAudio);
      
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
      console.log(`🎵 Generating audio for step ${currentStepIndex + 1}...`);
      
      const previousStep = currentStepIndex > 0 ? currentRecipe.processedSteps[currentStepIndex - 1] : undefined;
      const nextStep = currentStepIndex < currentRecipe.processedSteps.length - 1 
        ? currentRecipe.processedSteps[currentStepIndex + 1] 
        : undefined;

      const stepAudio = await TTSService.generateStepAudio(
        currentStep,
        currentStepIndex,
        currentRecipe.processedSteps.length,
        previousStep,
        nextStep
      );
      
      setCurrentAudio(stepAudio);
      
      console.log(`✅ Step ${currentStepIndex + 1} audio generated, starting playback...`);
      setIsGeneratingAudio(false);
      
      // Play the actual audio
      await playAudioFromBase64(stepAudio);
      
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
          { text: 'Done', onPress: () => router.replace('/(tabs)') }
        ]);
      }
    }
  };

  const handlePause = async () => {
    if (staticPlayer && isPlaying) {
      await staticPlayer.pause();
      setIsPlaying(false);
      console.log('🎵 Audio paused');
    }
  };

  const handleBack = () => {
    router.back();
  };

  // TEMPORARY: Test TTS audio generation
  const testTTSAudio = async () => {
    try {
      console.log('🧪 Testing TTS audio generation...');
      
      const testRecipe = {
        id: "test-recipe",
        title: "TTS Test Recipe",
        description: "Testing audio generation",
        difficulty: "beginner" as const,
        processedSteps: [{ 
          id: "step-1", 
          instruction: "This is a test cooking step for audio generation", 
          hasTimer: false 
        }],
        ingredients: [{ name: "Test ingredient", amount: "1", unit: "piece" }]
      };
      
      const audioBase64 = await TTSService.generateOverviewAudio(testRecipe);
      
      // Save with timestamp for easy identification
      const timestamp = Date.now();
      const testFilePath = `${FileSystem.documentDirectory}tts_test_${timestamp}.mp3`;
      
      await FileSystem.writeAsStringAsync(testFilePath, audioBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      const fileInfo = await FileSystem.getInfoAsync(testFilePath);
      
      console.log('✅ TTS Test Results:');
      console.log('📂 File path:', testFilePath);
      console.log('📏 Base64 length:', audioBase64.length);
      console.log('📁 File exists:', fileInfo.exists);
      console.log('📦 File size:', fileInfo.exists ? fileInfo.size : 'N/A');
      console.log('🎵 You can now test this audio file externally');
      
      // Also show an alert with the path
      Alert.alert('TTS Test Complete', `Audio saved to:\n${testFilePath}\n\nCheck console for details.`);
      
    } catch (error: unknown) {
      console.error('❌ TTS test failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      Alert.alert('TTS Test Failed', errorMessage);
    }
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

        <TouchableOpacity 
          style={[styles.controlButton, styles.debugButton]}
          onPress={async () => {
            console.log('🐛 Debug: Saving all cached audio files...');
            const savedFiles = await AudioDebugger.saveAllCachedAudio();
            await AudioDebugger.listDebugFiles();
            Alert.alert('Debug Audio', `Saved ${savedFiles.length} audio files. Check console for paths.`);
          }}
        >
          <Ionicons name="bug" size={20} color="white" />
          <Text style={styles.controlButtonText}>Debug</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.controlButton, styles.testButton]}
          onPress={() => {
            console.log('🧪 Starting Live API WebSocket test...');
            // Run test without awaiting to avoid React navigation conflicts
            setTimeout(async () => {
              try {
                await LiveTtsTestService.runPhase1Test();
                console.log('✅ Live API Phase 1 test completed - check console for results');
              } catch (error) {
                console.error('❌ Live API test failed:', error);
              }
            }, 100); // Small delay to let React settle
            Alert.alert('Live API Test', 'Phase 1 test starting. Check console for detailed results.');
          }}
        >
          <Ionicons name="radio" size={20} color="white" />
          <Text style={styles.controlButtonText}>Test Live</Text>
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
  debugButton: {
    backgroundColor: '#FF6B35',
  },
  testButton: {
    backgroundColor: '#9C27B0',
  },
  controlButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
});