# Speech-to-Text Implementation Plan

## Summary

**Goal:** Add real-time speech-to-text transcription to the learning canvas textarea using AssemblyAI's streaming API

**Type:** Feature

**Problem:** Users currently can only type answers, limiting natural interaction flow and accessibility

---

## Reasoning

**Why this approach:**
- AssemblyAI streaming API provides real-time transcription with confidence thresholds for natural turn detection (requirements doc)
- AudioContext + WebSocket pattern aligns with existing SSE streaming architecture (learning-canvas.tsx:handleSubmitAnswer)
- Component-level state management follows existing patterns in learning-canvas.tsx (useState for isSubmitting, etc.)
- Custom hook pattern matches existing useCourseMetadata/useNextQuestion patterns (learning-canvas.tsx:11)
- Existing toast system can handle error notifications seamlessly (investigation shows Sonner already configured)

**Alternatives considered:**
- MediaRecorder API: Rejected due to buffering delays incompatible with real-time streaming
- Server-side proxy: Rejected - direct client-to-AssemblyAI WebSocket reduces latency and complexity
- Global state management: Rejected - component-level state sufficient for recording functionality

---

## Impact Analysis

### Files to Create

**New Components (3 files):**
- `src/hooks/useSpeechToText.tsx` - Custom hook for recording state and AssemblyAI integration
- `src/components/learning/voice-recording-button.tsx` - Microphone button component
- `src/lib/speech-to-text/assembly-ai-client.ts` - AssemblyAI WebSocket client wrapper

### Files to Modify

**Environment Configuration (2 files):**
- `.env.local` - Add NEXT_PUBLIC_ASSEMBLYAI_API_KEY
- `.env.example` - Document required API key

**Package Configuration (1 file):**
- `package.json` - Add assemblyai dependency

**Main Integration (1 file):**
- `src/components/learning/learning-canvas.tsx:940-992` - Integrate voice button in textarea section
  - Add useSpeechToText hook import and usage
  - Integrate VoiceRecordingButton component next to existing buttons
  - Modify answer state to append transcribed text
  - Handle recording state in existing disabled logic

### Integration Points

**With Existing Systems:**
- Toast notifications via `import { toast } from "sonner"` (pattern from dashboard components)
- Textarea state management via existing setAnswer function (learning-canvas.tsx:944)
- Button styling using shadcn/ui Button component (learning-canvas.tsx:957-970)
- Loading states following Loader2 + animate-spin pattern (learning-canvas.tsx:964)
- Error handling following existing try/catch + toast.error pattern (dashboard components)

**State Management Integration:**
- Recording state managed alongside existing isSubmitting state
- Transcription appends to existing answer state via setAnswer(prev => prev + transcribedText)
- Microphone button disabled state coordinated with existing form disabled logic

---

## Current System

### Relevant Files

**Main Component:**
- `src/components/learning/learning-canvas.tsx:940-992` - Textarea and button area for answer input
  - Current state: answer, setAnswer, isSubmitting
  - Form submission via handleSubmitAnswer()
  - Existing disabled states and loading indicators
  - Enter key handling for submission (lines 948-953)

**Styling Patterns:**
- `src/components/ui/button.tsx` - Button variants and sizing (ghost, icon sizes)
- Icon usage: Loader2, AlertCircle from lucide-react (line 7)
- Animation: animate-spin class on Loader2 icons

**Error Handling:**
- Toast system configured in `src/app/(dashboard)/layout.tsx:24`
- Error patterns: toast.error(error instanceof Error ? error.message : fallback)

### Current Flow

User types in textarea → setAnswer updates state → Enter key or Submit button → handleSubmitAnswer() → SSE streaming response → MessageStream component displays feedback

---

## New System Design

### Architecture Overview

```
User clicks mic → Permission request → AudioContext setup → WebSocket to AssemblyAI →
Real-time transcription events → Append to textarea → User submits normally
```

### Component Structure

**useSpeechToText Hook:**
```typescript
interface SpeechToTextState {
  isRecording: boolean;
  isConnecting: boolean;
  transcriptionError: Error | null;
  isSupported: boolean;
}

const useSpeechToText = (onTranscription: (text: string) => void) => {
  // Returns: state, startRecording, stopRecording, cleanup
}
```

**VoiceRecordingButton Component:**
```typescript
interface VoiceRecordingButtonProps {
  isRecording: boolean;
  isConnecting: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  disabled?: boolean;
}
```

**AssemblyAI Client:**
```typescript
class AssemblyAIClient {
  connect(apiKey: string, params: ConnectionParams): Promise<void>
  send(audioData: ArrayBuffer): void
  onTranscription(callback: (text: string) => void): void
  disconnect(): void
}
```

### Integration in Learning Canvas

**Modified textarea section (lines 940-992):**
```typescript
// Add voice recording hook
const {
  state: speechState,
  startRecording,
  stopRecording
} = useSpeechToText((transcribedText) => {
  setAnswer(prev => prev + transcribedText);
});

// In button container (line 956), add:
<VoiceRecordingButton
  isRecording={speechState.isRecording}
  isConnecting={speechState.isConnecting}
  onStartRecording={startRecording}
  onStopRecording={stopRecording}
  disabled={isSubmitting || !currentQuestion || !speechState.isSupported}
/>
```

---

## Implementation Plan

### Batch 1: Environment & Dependencies (Parallel)
*All tasks can run simultaneously*

#### Task 1.1: Package Dependencies
- **Description:** Install AssemblyAI package
- **Complexity:** Simple
- **Files:** `package.json`
- **Command:** `pnpm add assemblyai`
- **Dependencies:** None
- **Success criteria:** Package installed and lock file updated

#### Task 1.2: Environment Configuration
- **Description:** Add API key environment variables
- **Complexity:** Simple
- **Files:** `.env.local`, `.env.example`
- **Changes:**
  - `.env.local`: Add `NEXT_PUBLIC_ASSEMBLYAI_API_KEY=your_key_here`
  - `.env.example`: Add `NEXT_PUBLIC_ASSEMBLYAI_API_KEY=` with documentation
- **Dependencies:** None
- **Success criteria:** Environment variables documented and configured

### Batch 2: Core Implementation (Sequential Dependencies)

#### Task 2.1: AssemblyAI Client Wrapper
- **Description:** Create WebSocket client for AssemblyAI
- **Complexity:** Complex
- **Files:** `src/lib/speech-to-text/assembly-ai-client.ts` (new file)
- **Implementation:**
  - WebSocket connection management
  - Audio data streaming
  - Transcription event parsing
  - Connection state tracking
  - Error handling and reconnection logic
- **Dependencies:** Task 1.1 (assemblyai package)
- **Recommended agent:** backend-developer
- **Success criteria:** Client can connect, stream audio, receive transcriptions

#### Task 2.2: Custom Hook Implementation
- **Description:** Create useSpeechToText hook
- **Complexity:** Complex
- **Files:** `src/hooks/useSpeechToText.tsx` (new file)
- **Implementation:**
  - MediaDevices permission handling
  - AudioContext setup and audio processing
  - AssemblyAI client integration
  - State management (recording, connecting, error states)
  - Resource cleanup on unmount
- **Dependencies:** Task 2.1 (AssemblyAI client)
- **Recommended agent:** frontend-ui-developer
- **Success criteria:** Hook manages recording lifecycle and provides transcription callbacks

#### Task 2.3: Voice Button Component
- **Description:** Create microphone button component
- **Complexity:** Medium
- **Files:** `src/components/learning/voice-recording-button.tsx` (new file)
- **Implementation:**
  - Mic/Square icon states with lucide-react
  - Button styling using shadcn/ui patterns (variant="ghost" size="icon")
  - Loading state with Loader2 + animate-spin
  - Recording state with animate-pulse + red background
  - ARIA labels and keyboard navigation
- **Dependencies:** None (can develop in isolation)
- **Recommended agent:** frontend-ui-developer
- **Success criteria:** Button shows correct states and handles click events

### Batch 3: Integration (Sequential Dependencies)

#### Task 3.1: Learning Canvas Integration
- **Description:** Integrate voice recording into learning canvas
- **Complexity:** Medium
- **Files:** `src/components/learning/learning-canvas.tsx:940-992`
- **Changes:**
  - Import useSpeechToText hook and VoiceRecordingButton
  - Add hook initialization with transcription callback
  - Place button in existing button container (line 956)
  - Coordinate disabled states with existing form logic
  - Handle transcription text appending to answer state
- **Dependencies:** Tasks 2.2, 2.3 (hook and button components)
- **Recommended agent:** frontend-ui-developer
- **Success criteria:** Voice button appears and integrates seamlessly with existing UI

### Batch 4: Error Handling & Polish (Parallel)

#### Task 4.1: Toast Error Integration
- **Description:** Add comprehensive error handling
- **Complexity:** Medium
- **Files:**
  - `src/hooks/useSpeechToText.tsx` (error states)
  - `src/lib/speech-to-text/assembly-ai-client.ts` (error handling)
- **Implementation:**
  - Permission denied: "Microphone access required for voice input"
  - API failures: "Voice transcription unavailable, please try again"
  - Browser compatibility: "Voice input not supported in this browser"
  - WebSocket errors: "Connection lost, please try again"
- **Dependencies:** Tasks 2.1, 2.2
- **Recommended agent:** frontend-ui-developer
- **Success criteria:** All error scenarios show appropriate toast messages

#### Task 4.2: Browser Compatibility
- **Description:** Add feature detection and graceful degradation
- **Complexity:** Medium
- **Files:** `src/hooks/useSpeechToText.tsx`
- **Implementation:**
  - Detect Web Audio API support
  - Detect MediaDevices API support
  - Detect WebSocket support
  - Return isSupported flag
  - Hide voice button when unsupported
- **Dependencies:** Task 2.2 (hook implementation)
- **Success criteria:** Feature gracefully degrades on unsupported browsers

#### Task 4.3: Accessibility Enhancements
- **Description:** Ensure full accessibility compliance
- **Complexity:** Simple
- **Files:** `src/components/learning/voice-recording-button.tsx`
- **Implementation:**
  - Screen reader announcements for state changes
  - Proper ARIA labels and descriptions
  - Keyboard navigation support (Enter/Space)
  - Focus management during recording
- **Dependencies:** Task 2.3 (button component)
- **Success criteria:** Component is fully accessible via keyboard and screen readers

---

## Technical Specifications

### AssemblyAI Configuration
```typescript
const CONNECTION_PARAMS = {
  sampleRate: 16000,
  formatTurns: false,
  endOfTurnConfidenceThreshold: 0.7,
  minEndOfTurnSilenceWhenConfident: 160,
  maxTurnSilence: 2400,
  language: "en"
}
```

### Audio Processing
- **Sample Rate:** 16kHz (AssemblyAI requirement)
- **Audio Format:** Raw PCM audio chunks
- **Processing:** AudioWorklet for low-latency real-time processing
- **Buffer Size:** Small chunks for minimal latency

### State Management
- **Component-level:** useState in useSpeechToText hook
- **Cleanup:** useEffect cleanup for MediaStream, AudioContext, WebSocket
- **Error Recovery:** Automatic cleanup and state reset on errors

---

## Parallelization Strategy

### Optimal Execution Order

**Phase 1 (Parallel):** Environment setup and dependencies
- Install package and configure environment simultaneously
- No dependencies between tasks
- ~5 minutes total

**Phase 2 (Sequential):** Core implementations
- AssemblyAI client → Custom hook → UI component
- Each task depends on previous completion
- Can develop button component in parallel with client/hook
- ~60 minutes total

**Phase 3 (Integration):**
- Learning canvas integration requires all core components
- Single task, cannot parallelize
- ~20 minutes

**Phase 4 (Parallel):** Polish and error handling
- Error handling, compatibility, accessibility can run simultaneously
- Independent improvements to existing components
- ~30 minutes total

### Recommended Execution

1. **Start Batch 1** (both tasks in parallel)
2. **Start Task 2.1** (AssemblyAI client)
3. **Start Task 2.3** (button component) - can run parallel to 2.1
4. **Start Task 2.2** (custom hook) - requires 2.1 completion
5. **Start Task 3.1** (integration) - requires 2.2, 2.3 completion
6. **Start Batch 4** (all tasks in parallel) - requires respective dependencies

**Total estimated time:** ~2 hours with optimal parallelization vs ~3+ hours sequential

---

## Success Criteria

1. **Functional Requirements Met:**
   - Microphone button toggles recording state
   - Real-time transcription appears in textarea
   - Text appends to existing content without disruption
   - Recording stops on silence detection or manual click
   - Form submission works normally after transcription

2. **Error Handling:**
   - Permission denied shows helpful toast message
   - API failures handled gracefully with retry option
   - Unsupported browsers hide voice feature
   - Network issues don't crash the component

3. **User Experience:**
   - Visual feedback clearly indicates recording state
   - Loading states provide feedback during connection
   - No disruption to existing keyboard shortcuts
   - Accessible via keyboard and screen readers

4. **Technical Quality:**
   - No memory leaks (proper cleanup of audio resources)
   - Component renders without console errors
   - Performance impact minimal on learning canvas
   - Cross-browser compatibility (Chrome, Firefox, Safari)

---

## Implementation Checklist

- [ ] Package dependencies installed (assemblyai)
- [ ] Environment variables configured (.env.local, .env.example)
- [ ] AssemblyAI client wrapper implemented
- [ ] useSpeechToText custom hook implemented
- [ ] VoiceRecordingButton component implemented
- [ ] Learning canvas integration completed
- [ ] Error handling with toast notifications
- [ ] Browser compatibility checks
- [ ] Accessibility features implemented
- [ ] Manual testing across browsers
- [ ] Integration testing with existing form flow