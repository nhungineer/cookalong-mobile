import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCookingStore } from '@/store/cookingStore';
import CameraViewComponent from '@/components/CameraView';
import RecipeReviewScreen from '@/components/RecipeReviewScreen';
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
    // Real recipe data extracted from actual recipe processing
    const sampleRecipe = {
      id: `sample_recipe_${Date.now()}`,
      title: "Chocolate Pomegranate Cloud Cake",
      originalText: "Alright, let's get ready to make a Chocolate Pomegranate Cloud Cake. This is a great one—it's got a rich history and a bit of a quirky personality. It's a good choice for someone who's comfortable in the kitchen and wants to take on a project with a big payoff.",
      processedSteps: [
        {
          id: "step_1",
          instruction: "Preheat your oven to 180 degrees Celsius, or 350 degrees Fahrenheit. Then, line the bottom of your 23-centimeter, or 9-inch, springform tin with baking paper.",
          subActions: ["Preheat oven to 180°C/350°F", "Line springform tin with baking paper"],
          estimatedTime: 5,
          hasTimer: true,
          timerDuration: 300,
          safetyWarnings: ["Handle hot oven carefully"]
        },
        {
          id: "step_2",
          instruction: "Grate or chop your dark chocolate into small pieces. In a small saucepan, melt your butter over gentle heat. Once melted, take the pan off the heat and stir in the chopped chocolate. Be gentle here. You don't want to over-stir.",
          subActions: ["Chop dark chocolate into small pieces", "Melt butter over gentle heat", "Stir in chocolate gently"],
          estimatedTime: 8,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: ["Don't overstir the chocolate", "Use gentle heat to prevent burning"]
        },
        {
          id: "step_3",
          instruction: "Separate all 6 of your eggs. Put the yolks in one bowl and the whites in a separate, clean bowl. This is an important step, so pay close attention.",
          subActions: ["Separate 6 eggs", "Put yolks in one bowl", "Put whites in separate clean bowl"],
          estimatedTime: 3,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: ["Make sure bowls are completely clean for egg whites"]
        },
        {
          id: "step_4",
          instruction: "With an electric mixer, whisk the yolks and 75 grams, or 2 and a half ounces, of the caster sugar until the mixture is really creamy. This might take about 3 to 4 minutes on a high speed.",
          subActions: ["Whisk egg yolks with 75g caster sugar", "Mix on high speed until creamy"],
          estimatedTime: 4,
          hasTimer: true,
          timerDuration: 240,
          safetyWarnings: []
        },
        {
          id: "step_5",
          instruction: "Gently fold the melted butter and chocolate mixture into the egg yolk mixture.",
          subActions: ["Fold chocolate mixture into egg yolks gently"],
          estimatedTime: 2,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: ["Fold gently to maintain texture"]
        },
        {
          id: "step_6",
          instruction: "In a separate, clean bowl, whisk the egg whites until they are just frothy. Then, slowly add the remaining 100 grams, or 3 and a half ounces, of caster sugar while you continue to whisk. Keep going until the mixture holds soft peaks.",
          subActions: ["Whisk egg whites until frothy", "Slowly add remaining 100g sugar", "Whisk to soft peaks"],
          estimatedTime: 5,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: ["Don't overwhip the egg whites"]
        },
        {
          id: "step_7",
          instruction: "Add a big spoonful of the whipped egg whites to the chocolate mixture to loosen it up. Then, carefully fold in the rest of the egg whites, keeping as much air in the mixture as possible.",
          subActions: ["Add spoonful of egg whites to chocolate", "Fold in remaining whites carefully"],
          estimatedTime: 3,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: ["Keep as much air in the mixture as possible"]
        },
        {
          id: "step_8",
          instruction: "Pour the batter into your prepared tin. Bake for about 35 minutes. It's better to under-cook this cake a little than to overcook it, as it should have some rise to it and then collapse slightly, creating a crater.",
          subActions: ["Pour batter into prepared tin", "Bake for 35 minutes"],
          estimatedTime: 35,
          hasTimer: true,
          timerDuration: 2100,
          safetyWarnings: ["Better to slightly undercook than overcook", "Cake should create a crater when cooling"]
        },
        {
          id: "step_9",
          instruction: "Leave the cake in the tin to cool completely. Don't worry if it sinks in the middle and looks like a crater—that's exactly what it's supposed to do.",
          subActions: ["Cool cake completely in tin", "Expect crater formation"],
          estimatedTime: 45,
          hasTimer: true,
          timerDuration: 2700,
          safetyWarnings: ["Crater formation is normal and desired"]
        },
        {
          id: "step_10",
          instruction: "Whip the cream with the icing sugar. You want to err on the side of under-whipping it, so it's velvety rather than stiff and grainy. When the cake is completely cool, run a knife around the edges of the tin to loosen the cake, and slide it onto a serving plate.",
          subActions: ["Whip cream with icing sugar", "Keep it velvety, not stiff", "Loosen cake and transfer to plate"],
          estimatedTime: 5,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: ["Don't overwhip the cream"]
        },
        {
          id: "step_11",
          instruction: "Spread the cream over the top of the cake. Sprinkle it with the pomegranate seeds and grated chocolate. For something special, you can also add a few torn rose petals.",
          subActions: ["Spread cream on cake", "Add pomegranate seeds", "Add grated chocolate", "Optional: add rose petals"],
          estimatedTime: 5,
          hasTimer: false,
          timerDuration: 0,
          safetyWarnings: []
        }
      ],
      ingredients: [
        { name: "caster sugar", amount: "175", unit: "grams", physicalState: "raw" as const },
        { name: "dark chocolate (70% cocoa)", amount: "250", unit: "grams", physicalState: "raw" as const },
        { name: "unsalted butter", amount: "125", unit: "grams", physicalState: "raw" as const },
        { name: "large eggs", amount: "6", unit: "whole", physicalState: "raw" as const },
        { name: "thick double cream", amount: "300", unit: "milliliters", physicalState: "raw" as const },
        { name: "icing sugar", amount: "2", unit: "teaspoons", physicalState: "raw" as const },
        { name: "pomegranate seeds", amount: "for decorating", unit: "", physicalState: "raw" as const },
        { name: "grated chocolate", amount: "for decorating", unit: "", physicalState: "raw" as const },
        { name: "dried rose petals", amount: "optional", unit: "", physicalState: "raw" as const }
      ],
      totalTime: 90,
      difficulty: "intermediate" as const,
      servings: 8
    };

    console.log('📝 Loading real extracted recipe for testing...');
    setRecipe(sampleRecipe);
    
    Alert.alert(
      'Real Recipe Loaded!', 
      'Chocolate Pomegranate Cloud Cake from actual extraction. Ready to test hands-free cooking with TTS.',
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

  if (recipeStage === 'reviewing' && currentRecipe) {
    return <RecipeReviewScreen />;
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
