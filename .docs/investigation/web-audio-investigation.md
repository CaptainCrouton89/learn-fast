# Web Audio API Investigation Report

## Overview

This investigation analyzed existing codebase patterns and Web Audio API integration approaches for implementing speech-to-text functionality with AssemblyAI's real-time streaming API in the learning-canvas.tsx component.

## Existing Codebase Analysis

### Audio/Media Code Search Results

**No existing audio recording code found** in the codebase. Search across the entire codebase for audio/media patterns returned:
- Speech-to-text requirements document (`.docs/requirements/speech-to-text-requirements.md`)
- No MediaRecorder, AudioContext, or navigator.mediaDevices usage
- No existing WebSocket connections for real-time data

### Existing Streaming Patterns

**Server-Sent Events (SSE) Implementation Found:**
- `src/components/learning/learning-canvas.tsx:handleSubmitAnswer()` - Uses fetch with ReadableStream
- `src/components/learning/message-stream.tsx` - Streaming feedback display
- `src/app/api/courses/[courseId]/learn/answer/route.ts` - SSE response generation

**Cleanup Patterns Found:**
- `src/components/ui/sidebar.tsx:28-30` - Event listener cleanup pattern:
  ```typescript
  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [toggleSidebar])
  ```

### Target Integration Point

**Location:** `src/components/learning/learning-canvas.tsx:940-992`
- Textarea input section with submit button
- Already implements loading states and error handling
- Uses existing toast system for notifications

## Technical Recommendations

### MediaRecorder vs AudioContext for AssemblyAI

**Recommended: AudioContext Approach**

**Why AudioContext over MediaRecorder:**
1. **Lower Latency**: MediaRecorder buffers audio before emission, causing observable delay
2. **Real-time Processing**: AudioContext with createScriptProcessor/AudioWorklet provides immediate access to raw audio data
3. **AssemblyAI Compatibility**: AssemblyAI examples use AudioWorklet for real-time streaming
4. **Better Control**: Direct access to audio buffers for WebSocket transmission

**MediaRecorder Limitations:**
- Built-in buffering delays real-time streaming
- Less suitable for low-latency applications
- Better for file-based recording scenarios

### Recommended Architecture

```typescript
interface AudioRecordingState {
  isRecording: boolean;
  isConnecting: boolean;
  transcriptionError: Error | null;
  audioContext: AudioContext | null;
  mediaStream: MediaStream | null;
  websocket: WebSocket | null;
}
```

### WebSocket Integration Pattern

**AssemblyAI WebSocket Configuration:**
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

**Connection Flow:**
1. Request microphone permission via `navigator.mediaDevices.getUserMedia()`
2. Create AudioContext and connect to MediaStream
3. Establish WebSocket connection to AssemblyAI
4. Process audio chunks via AudioWorklet
5. Send binary audio data over WebSocket
6. Receive real-time transcription events

## React Component Integration

### Component Structure for learning-canvas.tsx

```typescript
const useSpeechToText = () => {
  const [state, setState] = useState<AudioRecordingState>({
    isRecording: false,
    isConnecting: false,
    transcriptionError: null,
    audioContext: null,
    mediaStream: null,
    websocket: null
  });

  const startRecording = useCallback(async () => {
    // Implementation
  }, []);

  const stopRecording = useCallback(() => {
    // Implementation
  }, []);

  useEffect(() => {
    // Cleanup function
    return () => {
      state.mediaStream?.getTracks().forEach(track => track.stop());
      state.audioContext?.close();
      state.websocket?.close();
    };
  }, []);

  return { state, startRecording, stopRecording };
};
```

### Cleanup Patterns for Audio Resources

**Critical Cleanup Requirements:**
1. **MediaStream Tracks**: `mediaStream.getTracks().forEach(track => track.stop())`
2. **AudioContext**: `audioContext.close()`
3. **WebSocket**: `websocket.close()`
4. **Event Listeners**: Remove all audio processing listeners

**Following Existing Patterns:**
The codebase already demonstrates proper cleanup patterns in `sidebar.tsx`. Apply similar pattern for audio resources:

```typescript
useEffect(() => {
  // Setup audio resources
  return () => {
    // Cleanup all audio resources
    cleanup();
  };
}, []);
```

## Browser Compatibility Considerations

### Web Audio API Support
- **Chrome/Edge**: Full support including AudioWorklet
- **Firefox**: Full support, slightly different AudioWorklet implementation
- **Safari**: Good support, some iOS restrictions on AudioContext
- **Mobile**: iOS requires user gesture to create AudioContext

### WebSocket Support
- Universal browser support for WebSocket API
- Binary data transmission supported across all modern browsers

### getUserMedia Support
- Requires HTTPS in production
- Permission management varies by browser
- iOS Safari has specific microphone access patterns

## Implementation Strategy

### Phase 1: Basic Recording
1. Add microphone button to textarea area
2. Implement MediaStream capture with permission handling
3. Basic recording state management

### Phase 2: Real-time Transcription
1. AudioContext setup with audio processing
2. WebSocket connection to AssemblyAI
3. Real-time text streaming to textarea

### Phase 3: Polish & Error Handling
1. Comprehensive error handling for all failure modes
2. Toast notifications using existing system
3. Accessibility improvements

## Dependencies Required

```json
{
  "assemblyai": "^4.x.x"
}
```

**Environment Variables:**
```bash
NEXT_PUBLIC_ASSEMBLYAI_API_KEY=your_api_key_here
```

## Key Files to Modify

1. **`src/components/learning/learning-canvas.tsx`** - Main integration point
2. **`.env.local`** - Add AssemblyAI API key
3. **`package.json`** - Add assemblyai dependency

## Conclusion

The codebase has solid foundations for adding speech-to-text functionality:
- Existing streaming patterns with proper cleanup
- Component structure suitable for audio integration
- Toast system for error handling

**Recommended approach:** AudioContext + WebSocket for optimal real-time performance with AssemblyAI's streaming API.