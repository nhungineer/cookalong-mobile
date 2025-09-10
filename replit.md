# CookAlong - AI-Powered Recipe Assistant

## Overview
CookAlong is a multimodal AI-powered mobile app built with React Native and Expo. Users can take photos of recipes and get voice-guided, step-by-step cooking instructions with hands-free interaction.

## Current Implementation Status (Phase 1)

### ✅ Completed Features
1. **Expo Development Environment**
   - React Native app with Expo Router navigation
   - Web development server running on port 5000
   - Camera permissions configured for iOS and Android

2. **State Management**
   - Zustand store with persistent storage (AsyncStorage)
   - Complex cooking state tracking:
     - Recipe management with steps and ingredients
     - Multi-timer support for parallel cooking tasks
     - Voice interaction state management
     - Emergency mode handling
     - Session persistence across app restarts

3. **Camera Integration**
   - Native camera access with permission handling
   - Photo capture functionality
   - Professional camera UI with controls

4. **AI Processing Pipeline**
   - Google Gemini Flash 2.5 API integration
   - Recipe OCR and text extraction
   - Structured recipe analysis with confidence scoring
   - Safety warning detection
   - Support for both dev/prod API environments

5. **Recipe Processing**
   - Image-to-recipe conversion
   - Ingredient and step extraction
   - Cooking time estimation
   - Difficulty assessment
   - Recipe validation and error handling

### 🏗️ Architecture Decisions

**Backend Architecture**: Serverless approach using direct API calls to Gemini
- Pros: Simple deployment, cost-effective for MVP
- Cons: API keys in client (mitigated by Replit Secrets)

**State Management**: Zustand with AsyncStorage persistence
- Handles complex cooking state including timers, interruptions, and step tracking
- Automatic session restoration
- Optimistic UI updates

**Voice Interaction**: Half-cascading model (speech-to-text-to-speech)
- Better logging and reliability vs end-to-end speech
- Enables conversation history and debugging

**Timer Management**: Multiple simultaneous timers with context
- Each timer linked to specific cooking steps
- Background timer support planned

### 🔧 Technical Stack
- **Frontend**: React Native with Expo Router
- **State**: Zustand + AsyncStorage
- **AI**: Google Gemini Flash 2.5
- **Camera**: Expo Camera
- **Audio**: Expo AV, Expo Speech (planned)
- **Deployment**: Replit with environment-based configs

### 📱 Current User Flow
1. User opens CookAlong app
2. Taps "Capture Recipe" to open camera
3. Takes photo of recipe (physical book/paper)
4. AI processes image and extracts structured recipe data
5. User sees confidence score and recipe summary
6. Ready for Phase 2: Voice-guided cooking

### 🚫 Known Limitations
- Photo library selection temporarily disabled (module resolution issues)
- Voice interaction not yet implemented
- Text-to-speech conversion pending
- Timer functionality needs implementation
- Sample recipes feature placeholder

### 🖼️ Image Input Methods
- **Camera Capture**: Native camera access for real-time recipe scanning
- **Photo Upload**: Image picker for laptop testing and debugging
- Both methods use identical AI processing pipeline
- Permission handling for camera and photo library access

### 🔒 Security & API Management
- Separate dev/prod Gemini API keys via Replit Secrets
- Environment-based key selection (__DEV__ flag)
- API cost tracking separated by environment
- No sensitive data logged or cached

### 📊 Recipe Processing Capabilities
- Confidence scoring (0-1 scale)
- Safety warning extraction
- Cooking time estimation
- Difficulty assessment (beginner/intermediate/advanced)
- Multi-page recipe coherence checking
- Error handling for non-recipe images

## Next Implementation Phases

### Phase 2: Voice-Guided Cooking
- Text-to-speech with cooking-optimized prompts
- Voice command recognition ("Next", "Pause", "Repeat")
- Wake word detection
- Step-by-step voice guidance

### Phase 3: Interactive Features
- Question answering during cooking
- Measurement conversions
- Ingredient substitutions
- Cooking technique explanations
- Emergency safety protocols

### Phase 4: Advanced Features
- Multi-recipe handling
- Shopping list generation
- Cooking progress photos
- Recipe rating and notes
- Social sharing

## User Preferences
- Focus on hands-free cooking experience
- Prioritize safety warnings and clear instructions
- Support for both novice and experienced cooks
- Mobile-first design with accessibility in mind

## Development Notes
- All secrets managed via Replit Secrets
- Workflow configured for web development on port 5000
- Uses TypeScript for type safety
- Follows React Native best practices
- Optimized for both iOS and Android deployment
- Added expo-image-picker for laptop testing workflow

## Testing Features
- **Upload Recipe Button**: Added for laptop/desktop testing
- Located under "Capture Recipe" on home screen
- Uses expo-image-picker to select images from device library
- Processes uploaded images through same AI pipeline as camera capture
- Helpful for debugging without physical recipe books

Last Updated: September 10, 2025