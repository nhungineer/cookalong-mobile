import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCookingStore } from '@/store/cookingStore';
import CameraViewComponent from '@/components/CameraView';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import GeminiService from '@/services/geminiService';

export default function CookScreen() {
  const { 
    currentRecipe, 
    recipeStage, 
    showCamera, 
    isProcessingImage,
    showCameraView, 
    hideCameraView,
    setProcessingImage,
    setProcessingError,
    setRecipe
  } = useCookingStore();

  const handlePhotoTaken = async (uri: string) => {
    try {
      console.log('Photo taken:', uri);
      hideCameraView();
      
      // Navigate to processing screen immediately
      setProcessingImage(true);
      router.push('/processing');
      
      // Process the image with Gemini API in background
      const analysis = await GeminiService.extractRecipeFromImage(uri);
      
      if (!analysis.isRecipe) {
        setProcessingError('Image does not contain a recipe');
        router.back(); // Go back to home
        Alert.alert(
          'Not a Recipe', 
          'This doesn\'t appear to be a recipe image. Please take a photo of a recipe with clear text instructions.'
        );
        return;
      }

      if (analysis.confidence < 0.5) {
        setProcessingError('Image quality too low for processing');
        router.back(); // Go back to home
        Alert.alert(
          'Poor Quality Image', 
          'The recipe image quality is too low to process reliably. Please try again with better lighting and focus.'
        );
        return;
      }

      // Convert analysis to our recipe format
      const recipe = {
        id: `recipe_${Date.now()}`,
        title: analysis.title,
        originalText: `Processed from image on ${new Date().toLocaleDateString()}`,
        processedSteps: analysis.steps.map((step, index) => ({
          id: `step_${index}`,
          instruction: step.instruction,
          subActions: [step.instruction], // For now, treat each instruction as a single action
          estimatedTime: step.estimatedTime,
          hasTimer: step.hasTimer,
          timerDuration: step.timerDuration,
          safetyWarnings: step.safetyWarnings,
        })),
        ingredients: analysis.ingredients.map(ing => ({
          name: ing.name,
          amount: ing.amount,
          unit: ing.unit,
          physicalState: 'raw' as const,
        })),
        totalTime: analysis.totalTime,
        difficulty: analysis.difficulty,
        servings: analysis.servings,
      };

      // Save the recipe to store
      setRecipe(recipe);
      
      // Processing screen will automatically show completion and navigation buttons
      console.log('Navigate to recipe review');
      
    } catch (error) {
      console.error('Error processing photo:', error);
      setProcessingError('Failed to process recipe image. Please try again.');
      router.back(); // Go back to home
      Alert.alert(
        'Processing Error', 
        'Failed to process the recipe image. Please check your internet connection and try again.'
      );
    } finally {
      setProcessingImage(false);
    }
  };

  const handleStartCooking = () => {
    showCameraView();
  };

  const handleUploadRecipe = async () => {
    try {
      console.log('🖼️ Upload recipe button clicked');
      
      // Request media library permissions (not needed on web, but good practice)
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      console.log('📷 Permission status:', status);
      
      if (status !== 'granted') {
        console.log('❌ Permission denied');
        Alert.alert(
          'Permission Required',
          'Please allow access to your photo library to upload recipe images.'
        );
        return;
      }

      console.log('🗂️ Launching image picker...');
      // Launch image picker with web-compatible settings
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images, // Revert back - this works
        allowsEditing: false,
        quality: 0.8,
        exif: false,
      });

      console.log('📋 Image picker result:', JSON.stringify(result, null, 2));

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const imageUri = result.assets[0].uri;
        console.log('✅ Image selected from library:', imageUri);
        console.log('📦 Image asset details:', JSON.stringify(result.assets[0], null, 2));
        
        // Use the same processing logic as camera
        console.log('🔄 Starting image processing...');
        await handlePhotoTaken(imageUri);
      } else {
        console.log('❌ No image selected or operation canceled');
        console.log('📋 Full result:', JSON.stringify(result, null, 2));
      }
    } catch (error) {
      console.error('❌ Error picking image:', error);
      Alert.alert(
        'Upload Error',
        'Failed to upload image. Please try again.'
      );
    }
  };

  const handlePickSampleRecipe = () => {
    // Sample recipe data for testing TTS and hands-free cooking
    const sampleRecipe = {
      id: `sample_recipe_${Date.now()}`,
      title: "Classic Chocolate Chip Cookies",
      originalText: "Sample recipe for testing hands-free cooking functionality",
      processedSteps: [
        {
          id: "step_1",
          instruction: "Preheat your oven to 375 degrees Fahrenheit and line two baking sheets with parchment paper.",
          subActions: ["Preheat oven to 375°F", "Line baking sheets with parchment paper"],
          estimatedTime: 5,
          hasTimer: true,
          timerDuration: 300, // 5 minutes for oven preheating
          safetyWarnings: ["Use oven mitts when handling hot surfaces"]
        },
        {
          id: "step_2", 
          instruction: "In a large bowl, cream together the softened butter with both granulated and brown sugars until light and fluffy, about 3 to 4 minutes.",
          subActions: ["Cream butter and sugars together", "Mix until light and fluffy"],
          estimatedTime: 4,
          hasTimer: true,
          timerDuration: 240, // 4 minutes
          safetyWarnings: []
        },
        {
          id: "step_3",
          instruction: "Beat in the eggs one at a time, then add vanilla extract and mix until well combined.",
          subActions: ["Add eggs one at a time", "Add vanilla extract", "Mix until combined"],
          estimatedTime: 2,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: []
        },
        {
          id: "step_4",
          instruction: "In a separate bowl, whisk together flour, baking soda, and salt.",
          subActions: ["Whisk flour, baking soda, and salt together"],
          estimatedTime: 1,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: []
        },
        {
          id: "step_5",
          instruction: "Gradually add the dry ingredients to the wet ingredients, mixing until just combined. Don't overmix.",
          subActions: ["Gradually add dry ingredients", "Mix until just combined"],
          estimatedTime: 2,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: ["Don't overmix the dough"]
        },
        {
          id: "step_6",
          instruction: "Fold in the chocolate chips until evenly distributed throughout the dough.",
          subActions: ["Fold in chocolate chips", "Distribute evenly"],
          estimatedTime: 1,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: []
        },
        {
          id: "step_7",
          instruction: "Drop rounded tablespoons of dough onto the prepared baking sheets, spacing them about 2 inches apart.",
          subActions: ["Drop dough onto baking sheets", "Space 2 inches apart"],
          estimatedTime: 5,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: []
        },
        {
          id: "step_8",
          instruction: "Bake for 9 to 11 minutes, until the edges are golden brown but centers still look slightly underbaked.",
          subActions: ["Bake cookies", "Check for golden brown edges"],
          estimatedTime: 10,
          hasTimer: true,
          timerDuration: 600, // 10 minutes
          safetyWarnings: ["Use oven mitts", "Watch carefully to prevent burning"]
        },
        {
          id: "step_9",
          instruction: "Let cookies cool on the baking sheet for 5 minutes, then transfer to a wire rack to cool completely.",
          subActions: ["Cool on baking sheet for 5 minutes", "Transfer to wire rack"],
          estimatedTime: 5,
          hasTimer: true,
          timerDuration: 300, // 5 minutes
          safetyWarnings: ["Cookies will be very hot"]
        }
      ],
      ingredients: [
        { name: "butter", amount: "1", unit: "cup", physicalState: "raw" as const },
        { name: "granulated sugar", amount: "3/4", unit: "cup", physicalState: "raw" as const },
        { name: "brown sugar", amount: "3/4", unit: "cup", physicalState: "raw" as const },
        { name: "large eggs", amount: "2", unit: "whole", physicalState: "raw" as const },
        { name: "vanilla extract", amount: "2", unit: "teaspoon", physicalState: "raw" as const },
        { name: "all-purpose flour", amount: "2 1/4", unit: "cups", physicalState: "raw" as const },
        { name: "baking soda", amount: "1", unit: "teaspoon", physicalState: "raw" as const },
        { name: "salt", amount: "1", unit: "teaspoon", physicalState: "raw" as const },
        { name: "chocolate chips", amount: "2", unit: "cups", physicalState: "raw" as const }
      ],
      totalTime: 35,
      difficulty: "beginner" as const,
      servings: 36
    };

    console.log('📝 Loading sample recipe for testing...');
    setRecipe(sampleRecipe);
    
    Alert.alert(
      'Sample Recipe Loaded!', 
      'Chocolate Chip Cookies recipe loaded. You can now test hands-free cooking with TTS audio.',
      [
        { text: 'Test Hands-Free Cooking', onPress: () => router.push('/handsfree-cooking') },
        { text: 'Stay on Home', style: 'cancel' }
      ]
    );
  };

  if (showCamera) {
    return (
      <CameraViewComponent 
        onPhotoTaken={handlePhotoTaken}
        onClose={hideCameraView}
      />
    );
  }

  return (
    <ThemedView style={styles.container}>
      <StatusBar style="auto" />
      
      {/* Header */}
      <View style={styles.header}>
        <ThemedText type="title" style={styles.title}>CookAlong</ThemedText>
        <ThemedText style={styles.subtitle}>
          Your AI cooking companion
        </ThemedText>
      </View>

      {/* Current Recipe Status */}
      {currentRecipe && (
        <View style={styles.currentRecipeCard}>
          <ThemedText type="subtitle">Current Recipe</ThemedText>
          <ThemedText style={styles.recipeName}>{currentRecipe.title}</ThemedText>
          <ThemedText style={styles.recipeStage}>Stage: {recipeStage}</ThemedText>
        </View>
      )}

      {/* Main Action Area */}
      <View style={styles.mainContent}>
        {!currentRecipe ? (
          <>
            <View style={styles.welcomeSection}>
              <Ionicons name="camera" size={80} color="#007AFF" style={styles.cameraIcon} />
              <ThemedText type="subtitle" style={styles.welcomeTitle}>
                Ready to Cook?
              </ThemedText>
              <ThemedText style={styles.welcomeText}>
                Take a photo of your recipe and I'll guide you through every step with voice instructions.
              </ThemedText>
            </View>

            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={[styles.primaryButton, isProcessingImage && styles.disabledButton]} 
                onPress={handleStartCooking}
                disabled={isProcessingImage}
              >
                <Ionicons name="camera" size={24} color="white" style={styles.buttonIcon} />
                <Text style={styles.primaryButtonText}>
                  {isProcessingImage ? 'Processing...' : 'Capture Recipe'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.uploadButton, isProcessingImage && styles.disabledButton]} 
                onPress={handleUploadRecipe}
                disabled={isProcessingImage}
              >
                <Ionicons name="cloud-upload" size={24} color="#007AFF" style={styles.buttonIcon} />
                <Text style={styles.uploadButtonText}>Upload Recipe</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.secondaryButton} onPress={handlePickSampleRecipe}>
                <Ionicons name="book" size={24} color="#007AFF" style={styles.buttonIcon} />
                <Text style={styles.secondaryButtonText}>Load Sample Recipe</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.features}>
              <ThemedText style={styles.featuresTitle}>What CookAlong does:</ThemedText>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                <ThemedText style={styles.featureText}>Reads recipes from photos</ThemedText>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                <ThemedText style={styles.featureText}>Guides you step-by-step with voice</ThemedText>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                <ThemedText style={styles.featureText}>Answers cooking questions</ThemedText>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                <ThemedText style={styles.featureText}>Manages timers automatically</ThemedText>
              </View>
            </View>
          </>
        ) : (
          <View style={styles.continueSection}>
            <ThemedText type="subtitle">Continue Cooking</ThemedText>
            <TouchableOpacity style={styles.primaryButton}>
              <Ionicons name="play" size={24} color="white" style={styles.buttonIcon} />
              <Text style={styles.primaryButtonText}>Resume Recipe</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  subtitle: {
    fontSize: 16,
    marginTop: 8,
    opacity: 0.7,
  },
  currentRecipeCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
  },
  recipeName: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 8,
  },
  recipeStage: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  mainContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  welcomeSection: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  cameraIcon: {
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  welcomeText: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    opacity: 0.7,
    paddingHorizontal: 20,
  },
  actionButtons: {
    gap: 16,
    marginBottom: 40,
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 8,
  },
  disabledButton: {
    backgroundColor: '#999',
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  uploadButton: {
    backgroundColor: '#F0F8FF',
    borderWidth: 2,
    borderColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 8,
  },
  uploadButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 8,
  },
  secondaryButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonIcon: {
    marginRight: 4,
  },
  features: {
    gap: 12,
  },
  featuresTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureText: {
    fontSize: 16,
    flex: 1,
  },
  continueSection: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 20,
  },
});
