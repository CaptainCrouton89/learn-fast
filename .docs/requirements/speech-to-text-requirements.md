# Speech-to-Text Feature Requirements

## Overview
Add real-time speech-to-text transcription to the learning canvas textarea input using AssemblyAI's streaming API.

## User Story
As a learner, I want to use voice input to answer questions so that I can provide answers more naturally and quickly.

## Happy Path
1. User clicks microphone icon on textarea input area
2. Browser requests microphone permission (if not already granted)
3. Recording starts, microphone icon changes to "stop" state with visual indicator
4. User speaks and sees real-time transcription appearing in the textarea
5. AssemblyAI detects end of turn (silence + confidence threshold)
6. User can click mic icon again or hit Enter to finalize
7. Transcribed text remains in textarea, ready for submission

## Functional Requirements

### Recording Control
- Microphone icon button positioned near textarea
- Toggle behavior: Click to start/stop recording
- Visual states:
  - Idle: Microphone icon
  - Recording: Stop icon with pulsing/animated indicator
  - Loading: Spinner while connecting to AssemblyAI

### Transcription Behavior
- Real-time streaming: Text appears as user speaks
- Text accumulation: Append to existing textarea content (not replace)
- Manual editing: User can type/edit text during recording
- End-of-turn detection: Use AssemblyAI confidence thresholds
  - `endOfTurnConfidenceThreshold`: 0.7
  - `minEndOfTurnSilenceWhenConfident`: 160ms
  - `maxTurnSilence`: 2400ms

### Submission Flow
- No auto-submission: Recording stop does NOT submit answer
- Existing submission: User must press Enter or "Submit Answer" button

### Error Handling
- Permission denial: Show toast notification with instructions
- API failures: Show toast with error message and retry option
- Microphone unavailable: Disable mic button with tooltip
- Browser incompatibility: Hide mic button if Web Audio API unavailable

## Technical Requirements

### Frontend Implementation
- **Component**: `learning-canvas.tsx` (lines 940-992, input section)
- **Recording**: Browser Web Audio API (MediaRecorder or AudioContext)
- **AssemblyAI Integration**:
  - Real-time streaming transcription API
  - WebSocket connection for audio streaming
  - Parse `Turn` events for `transcript` field
- **State Management**: Component-level useState
  - `isRecording: boolean`
  - `isConnecting: boolean`
  - `transcriptionError: Error | null`

### Backend Requirements
- **Environment Variable**: `ASSEMBLYAI_API_KEY`
- **Audio Processing**: Browser sends raw audio chunks via WebSocket
- **No server-side proxy needed**: Direct client-to-AssemblyAI WebSocket connection

### AssemblyAI Configuration
```typescript
const CONNECTION_PARAMS = {
  sampleRate: 16000,
  formatTurns: false,
  endOfTurnConfidenceThreshold: 0.7,
  minEndOfTurnSilenceWhenConfident: 160,
  maxTurnSilence: 2400,
  keytermsPrompt: [],
  language: "en"
}
```

### UI/UX Requirements
- Toast notifications using existing toast system (shadcn/ui)
- Icon library: lucide-react (already used in project)
  - `Mic` icon for idle state
  - `Square` or `StopCircle` icon for recording state
  - `Loader2` icon for connecting state
- Accessibility:
  - ARIA labels for icon button
  - Keyboard navigation support
  - Screen reader announcements for state changes

## Out of Scope
- Audio playback/review of recordings
- Saving audio files
- Multi-language support (English only for v1)
- Custom wake words or hotkey activation
- Offline transcription

## Dependencies
- `assemblyai` package (npm install)
- Browser Web Audio API
- Existing shadcn/ui toast component

## Success Criteria
1. User can start/stop recording with single click
2. Transcription appears in real-time as user speaks
3. Text appends to existing content without disruption
4. Errors are handled gracefully with user feedback
5. Feature works in Chrome, Firefox, Safari (latest versions)
6. Recording state is visually clear at all times
