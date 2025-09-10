import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  SafeAreaView,
  Dimensions 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCookingStore } from '@/store/cookingStore';

type TabType = 'overview' | 'ingredients' | 'steps';

export default function RecipeReviewScreen() {
  const { currentRecipe } = useCookingStore();
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  if (!currentRecipe) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>No recipe found</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.errorButton}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleStartCooking = () => {
    // TODO: Navigate to cooking mode
    console.log('Start cooking mode');
    // For now, go back to home
    router.push('/(tabs)');
  };

  const handleEditRecipe = () => {
    // TODO: Open recipe editing
    console.log('Edit recipe');
  };

  const renderOverview = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      <View style={styles.overviewSection}>
        <Text style={styles.sectionTitle}>Recipe Summary</Text>
        <View style={styles.summaryList}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Servings:</Text>
            <Text style={styles.summaryValue}>{currentRecipe.servings || 'N/A'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Time:</Text>
            <Text style={styles.summaryValue}>{currentRecipe.totalTime || 'N/A'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Difficulty:</Text>
            <Text style={styles.summaryValue}>{currentRecipe.difficulty || 'Medium'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Ingredients:</Text>
            <Text style={styles.summaryValue}>{currentRecipe.ingredients.length}</Text>
          </View>
        </View>
      </View>

      <View style={styles.overviewSection}>
        <Text style={styles.sectionTitle}>Description</Text>
        <Text style={styles.overviewText}>
          {currentRecipe.originalText || `This recipe contains ${currentRecipe.ingredients.length} ingredients and ${currentRecipe.processedSteps.length} steps.`}
        </Text>
        {currentRecipe.processedSteps.some(step => step.hasTimer) && (
          <Text style={styles.overviewText}>
            ⏱️ Some steps include timers for precise cooking.
          </Text>
        )}
        {currentRecipe.processedSteps.some(step => step.safetyWarnings && step.safetyWarnings.length > 0) && (
          <Text style={styles.warningText}>
            ⚠️ This recipe includes safety warnings - please read carefully.
          </Text>
        )}
      </View>
    </ScrollView>
  );

  const renderIngredients = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      <View style={styles.ingredientsList}>
        {currentRecipe.ingredients.map((ingredient, index) => (
          <View key={index} style={styles.ingredientItem}>
            <Text style={styles.ingredientNumber}>{index + 1}.</Text>
            <View style={styles.ingredientDetails}>
              <Text style={styles.ingredientAmount}>
                {ingredient.amount} {ingredient.unit}
              </Text>
              <Text style={styles.ingredientName}>{ingredient.name}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderSteps = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      <View style={styles.stepsList}>
        {currentRecipe.processedSteps.map((step, index) => (
          <View key={step.id} style={styles.stepItem}>
            <View style={styles.stepHeader}>
              <Text style={styles.stepNumber}>{index + 1}.</Text>
              {step.hasTimer && (
                <View style={styles.timerBadge}>
                  <Ionicons name="timer-outline" size={14} color="#4285F4" />
                  <Text style={styles.timerText}>{step.timerDuration}</Text>
                </View>
              )}
            </View>
            <Text style={styles.stepInstruction}>{step.instruction}</Text>
            {step.safetyWarnings && step.safetyWarnings.length > 0 && (
              <View style={styles.warningContainer}>
                <Ionicons name="warning" size={16} color="#FF6B35" />
                <Text style={styles.warningText}>
                  {step.safetyWarnings.join('. ')}
                </Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return renderOverview();
      case 'ingredients':
        return renderIngredients();
      case 'steps':
        return renderSteps();
      default:
        return renderOverview();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerSubtitle}>Review recipe content and start cooking</Text>
        <TouchableOpacity onPress={handleEditRecipe} style={styles.editButton}>
          <Ionicons name="create-outline" size={24} color="#4285F4" />
        </TouchableOpacity>
      </View>

      {/* Recipe Badge */}
      <View style={styles.recipeBadge}>
        <Text style={styles.badgeText}>RECIPE</Text>
      </View>

      {/* Recipe Title */}
      <Text style={styles.recipeTitle}>{currentRecipe.title}</Text>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overview' && styles.activeTab]}
          onPress={() => setActiveTab('overview')}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.activeTabText]}>
            Overview
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'ingredients' && styles.activeTab]}
          onPress={() => setActiveTab('ingredients')}
        >
          <Text style={[styles.tabText, activeTab === 'ingredients' && styles.activeTabText]}>
            Ingredients ({currentRecipe.ingredients.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'steps' && styles.activeTab]}
          onPress={() => setActiveTab('steps')}
        >
          <Text style={[styles.tabText, activeTab === 'steps' && styles.activeTabText]}>
            Steps ({currentRecipe.processedSteps.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      <View style={styles.contentContainer}>
        {renderTabContent()}
      </View>

      {/* Start Cooking Button */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.startButton} onPress={handleStartCooking}>
          <Text style={styles.startButtonText}>START COOKING</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    marginRight: 12,
  },
  headerSubtitle: {
    flex: 1,
    fontSize: 16,
    color: '#666',
  },
  editButton: {
    marginLeft: 12,
  },
  recipeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8F2FE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginTop: 16,
    marginHorizontal: 16,
  },
  badgeText: {
    fontSize: 12,
    color: '#4285F4',
    fontWeight: '600',
  },
  recipeTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a1a1a',
    marginTop: 8,
    marginHorizontal: 16,
    marginBottom: 20,
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    marginHorizontal: 16,
  },
  tab: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 20,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#4285F4',
  },
  tabText: {
    fontSize: 16,
    color: '#999',
  },
  activeTabText: {
    color: '#4285F4',
    fontWeight: '600',
  },
  contentContainer: {
    flex: 1,
  },
  tabContent: {
    flex: 1,
    paddingHorizontal: 16,
  },
  overviewSection: {
    marginTop: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  summaryList: {
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
    minWidth: 100,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginLeft: 8,
  },
  overviewText: {
    fontSize: 16,
    color: '#666',
    lineHeight: 22,
    marginBottom: 8,
  },
  warningText: {
    fontSize: 14,
    color: '#FF6B35',
    marginTop: 8,
  },
  ingredientsList: {
    paddingTop: 16,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  ingredientNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4285F4',
    marginRight: 12,
    minWidth: 20,
  },
  ingredientDetails: {
    flex: 1,
  },
  ingredientAmount: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  ingredientName: {
    fontSize: 16,
    color: '#1a1a1a',
  },
  stepsList: {
    paddingTop: 16,
  },
  stepItem: {
    marginBottom: 20,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4285F4',
    marginRight: 8,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F2FE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 'auto',
  },
  timerText: {
    fontSize: 12,
    color: '#4285F4',
    marginLeft: 4,
  },
  stepInstruction: {
    fontSize: 16,
    color: '#1a1a1a',
    lineHeight: 22,
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 8,
    padding: 8,
    backgroundColor: '#FFF5F3',
    borderRadius: 6,
  },
  buttonContainer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  startButton: {
    backgroundColor: '#4285F4',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  startButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 16,
  },
  errorButton: {
    fontSize: 16,
    color: '#4285F4',
  },
});