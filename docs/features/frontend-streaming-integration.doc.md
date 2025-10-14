# Frontend Streaming Integration

## Overview
The frontend learning interface consumes a split endpoint architecture: a GET endpoint for questions and a POST streaming endpoint for answer evaluation. The UI progressively displays feedback text, comprehension scores, and follow-up questions using Server-Sent Events (SSE) for real-time streaming.

## User Perspective
Users interact with a conversational learning interface:
1. They see a question appear (either from initial load or after answering)
2. They type an answer in a textarea
3. After clicking "Submit Answer", they immediately see their answer added to the conversation
4. AI feedback streams in word-by-word with a typing indicator
5. A comprehension score appears (either during or after the feedback stream)
6. The next question streams in automatically after feedback completes
7. Phase transitions appear as special celebration cards when mastery thresholds are reached

## Data Flow

### Initial Question Loading
1. User navigates to learning page
2. `LearningCanvas` component initializes
3. Component attempts to load conversation history from:
   - localStorage (cached messages from previous session)
   - sessionStorage (prefetched question from last answer)
   - Database via `GET /api/courses/{courseId}/progress` (session_memory)
4. Component fetches first question via `GET /api/courses/{courseId}/learn/question`
5. Question data is converted to a `Message` object and added to the conversation stream

### Answer Submission Flow
1. User types answer and clicks "Submit Answer" (or Ctrl+Enter)
2. User's answer is immediately added to the message stream as an `answer` message
3. Empty streaming `feedback` message is created with `isStreaming: true`
4. Frontend calls `POST /api/courses/{courseId}/learn/answer` with:
   ```typescript
   {
     phase: string,
     concept: string,
     userAnswer: string,
     questionData: QuestionData
   }
   ```
5. Response stream is consumed via `ReadableStream` API
6. SSE events are parsed and handled:
   - `text-delta`: Accumulates feedback text, updates streaming message
   - `score`: Updates message with comprehension score (0-1)
   - `question-delta`: Creates new streaming question message
   - `metadata`: Handles phase transitions and completion
7. Streaming states are cleared when message finalization occurs
8. Messages are persisted to localStorage after each update

### Stream Processing Details
```typescript
// 1. Fetch with streaming
const response = await fetch('/api/courses/.../learn/answer', {
  method: 'POST',
  body: JSON.stringify({ userAnswer, questionData, ... })
});

// 2. Get reader from response body
const reader = response.body.getReader();
const decoder = new TextDecoder();

// 3. Process chunks
while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  // 4. Decode chunk and split by newlines
  const chunk = decoder.decode(value, { stream: true });
  const lines = chunk.split('\n');

  // 5. Parse SSE format: "data: {json}\n\n"
  for (const line of lines) {
    if (!line.startsWith('data: ')) continue;

    const data = line.slice(6); // Remove "data: " prefix
    if (data === '[DONE]') continue;

    const parsed = JSON.parse(data);

    // 6. Handle event types
    switch (parsed.type) {
      case 'text-delta':
        // Update streaming feedback message
        break;
      case 'score':
        // Add score to feedback message
        break;
      case 'question-delta':
        // Create/update streaming question
        break;
      case 'metadata':
        // Handle phase transition
        break;
    }
  }
}
```

## Implementation

### Key Files
- `src/components/learning/learning-canvas.tsx` - Main learning orchestrator, handles API calls and state
- `src/components/learning/message-stream.tsx` - Message rendering with streaming indicators
- `src/app/api/courses/[courseId]/learn/question/route.ts` - GET endpoint for next question
- `src/app/api/courses/[courseId]/learn/answer/route.ts` - POST endpoint for streaming answer evaluation

### Frontend Architecture

**State Management** (`learning-canvas.tsx`):
```typescript
// Local state
const [messages, setMessages] = useState<Message[]>([]);           // Conversation history
const [answer, setAnswer] = useState("");                          // Current answer input
const [isSubmitting, setIsSubmitting] = useState(false);           // Submit in progress
const [currentQuestion, setCurrentQuestion] = useState<QuestionData | null>(null); // Active question
const [error, setError] = useState<Error | null>(null);            // Error state

// Message types
type Message =
  | { id, role: "assistant", type: "question", content, questionData, timestamp, isStreaming? }
  | { id, role: "user", type: "answer", content, timestamp }
  | { id, role: "assistant", type: "feedback", content, score?, timestamp, isStreaming? }
  | { id, role: "system", type: "phase-transition", from, to, reason, timestamp }
```

**localStorage Persistence**:
```typescript
// Save after each message update (keeps last 50 messages)
function persistMessages(msgs: Message[]) {
  const trimmed = msgs.slice(-50);
  localStorage.setItem(`messages-${courseId}`, JSON.stringify(trimmed));
}

// Load on initialization
const cachedMessages = localStorage.getItem(`messages-${courseId}`);
if (cachedMessages) {
  const parsed = JSON.parse(cachedMessages);
  // Rehydrate Date objects
  const messages = parsed.map(msg => ({
    ...msg,
    timestamp: new Date(msg.timestamp)
  }));
  setMessages(messages);
}
```

**SSE Event Types**:
```typescript
// text-delta: Streaming feedback content
{
  type: "text-delta",
  content: string  // Text chunk to append
}

// score: Comprehension score (can arrive during or after text stream)
{
  type: "score",
  score: number  // 0-1 comprehension score
}

// question-delta: Streaming follow-up question
{
  type: "question-delta",
  content: string  // Question text chunk to append
}

// metadata: Phase transitions and completion
{
  type: "metadata",
  transitioned: boolean,
  newPhase?: string,
  transitionReason?: string,
  error?: string
}

// Stream termination
"[DONE]"
```

### Database
- Tables: `course_progress` - Stores `session_memory.messages` (server-side conversation history)
- Flow: Frontend reads from session_memory on init, server updates after each answer

## Streaming Phases

### Phase 1: Feedback Streaming
```typescript
// Create streaming feedback message
const streamingMessageId = `f-${Date.now()}`;
const streamingMessage: Message = {
  id: streamingMessageId,
  role: "assistant",
  type: "feedback",
  content: "",
  isStreaming: true,
  timestamp: new Date()
};

setMessages(prev => [...prev, streamingMessage]);

// Update as text-delta events arrive
if (parsed.type === "text-delta") {
  accumulatedContent += parsed.content;

  setMessages(prev =>
    prev.map(msg =>
      msg.id === streamingMessageId
        ? { ...msg, content: accumulatedContent }
        : msg
    )
  );
}
```

### Phase 2: Score Arrival
```typescript
// Score can arrive during or after text streaming
if (parsed.type === "score") {
  setMessages(prev =>
    prev.map(msg =>
      msg.id === streamingMessageId
        ? { ...msg, score: parsed.score }
        : msg
    )
  );
}
```

### Phase 3: Question Streaming
```typescript
// First question-delta chunk marks end of feedback
if (parsed.type === "question-delta") {
  if (!textStreamComplete) {
    textStreamComplete = true;

    // Finalize feedback message
    setMessages(prev =>
      prev.map(msg =>
        msg.id === streamingMessageId
          ? { ...msg, isStreaming: false }
          : msg
      )
    );
  }

  // Create/update streaming question
  if (!questionMessageId) {
    questionMessageId = `q-${Date.now()}`;
    const questionMessage: Message = {
      id: questionMessageId,
      role: "assistant",
      type: "question",
      content: parsed.content,
      questionData: { question: parsed.content, questionType: "concept" },
      isStreaming: true,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, questionMessage]);
  } else {
    // Append to existing streaming question
    accumulatedQuestion += parsed.content;
    setMessages(prev =>
      prev.map(msg =>
        msg.id === questionMessageId
          ? { ...msg, content: accumulatedQuestion }
          : msg
      )
    );
  }
}
```

### Phase 4: Finalization
```typescript
// After stream completes, finalize all streaming messages
setMessages(prev =>
  prev.map(msg => {
    if (msg.id === streamingMessageId) {
      return {
        ...msg,
        content: accumulatedContent,
        score: finalData.score,
        isStreaming: false
      };
    }
    if (msg.id === questionMessageId) {
      return {
        ...msg,
        content: accumulatedQuestion,
        isStreaming: false
      };
    }
    return msg;
  })
);

// Persist to localStorage
persistMessages(messages);

// Set as current question
setCurrentQuestion({
  question: accumulatedQuestion,
  questionType: "concept"
});
```

## UI Component Integration

### MessageStream Component
Renders all message types with progressive display:

**Question Message** (`message-stream.tsx:121-184`):
```typescript
function QuestionMessage({ message }) {
  const isStreaming = message.isStreaming ?? false;

  return (
    <div className="flex items-start gap-3">
      {/* Icon with pulse animation during streaming */}
      <div className={cn(
        "h-8 w-8 rounded-full bg-primary/10",
        isStreaming && "animate-pulse"
      )}>
        <MessageCircle />
      </div>

      <Card>
        <CardContent>
          {/* Question type badge */}
          <Badge>{message.questionData.questionType}</Badge>

          {/* Question text with markdown support */}
          <ReactMarkdown>{message.content}</ReactMarkdown>

          {/* Typing indicator during streaming */}
          {isStreaming && <TypingIndicator />}

          {/* Hint (only shown when not streaming) */}
          {!isStreaming && message.questionData.hint && (
            <div className="hint">{message.questionData.hint}</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
```

**Feedback Message** (`message-stream.tsx:226-299`):
```typescript
function FeedbackMessage({ message }) {
  const isStreaming = message.isStreaming ?? false;
  const scorePercentage = message.score !== undefined
    ? Math.round(message.score * 100)
    : null;

  return (
    <div className="flex items-start gap-3">
      <div className={cn(
        "h-8 w-8 rounded-full bg-accent/10",
        isStreaming && "animate-pulse"
      )}>
        <Sparkles />
      </div>

      <Card>
        <CardContent>
          {/* Score badge with skeleton during streaming */}
          {isStreaming ? (
            <Skeleton className="h-7 w-16" />
          ) : scorePercentage !== null ? (
            <Badge className={getScoreColor(scorePercentage).badge}>
              {scorePercentage}%
            </Badge>
          ) : null}

          {/* Progress bar (only when complete) */}
          {!isStreaming && scorePercentage !== null && (
            <div className="progress-bar">
              <div
                style={{ width: `${scorePercentage}%` }}
                className={getScoreColor(scorePercentage).progress}
              />
            </div>
          )}

          {/* Feedback text with markdown */}
          <ReactMarkdown>{message.content}</ReactMarkdown>

          {/* Typing indicator during streaming */}
          {isStreaming && <TypingIndicator />}
        </CardContent>
      </Card>
    </div>
  );
}
```

**Auto-scroll Behavior** (`message-stream.tsx:72-74`):
```typescript
export function MessageStream({ messages }) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on any message update (streaming or new message)
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]); // Re-runs on every state update

  return (
    <div className="overflow-y-auto">
      {messages.map(msg => <MessageComponent key={msg.id} message={msg} />)}
      <div ref={messagesEndRef} />
    </div>
  );
}
```

## Error Handling

### Stream Failure Recovery
```typescript
try {
  // Stream processing loop
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    // Parse and handle events...
  }
} catch (streamError) {
  // Show partial content with error indicator
  setMessages(prev =>
    prev.map(msg =>
      msg.id === streamingMessageId
        ? {
            ...msg,
            content: accumulatedContent || "Error: Failed to receive complete feedback",
            isStreaming: false
          }
        : msg
    )
  );

  throw streamError;
}
```

### Network Error Handling
```typescript
async function handleSubmitAnswer() {
  try {
    const response = await fetch('/api/courses/.../learn/answer', { ... });

    if (!response.ok) {
      throw new Error("Failed to evaluate answer");
    }

    if (!response.body) {
      throw new Error("No response body");
    }

    // Process stream...
  } catch (err) {
    setError(err instanceof Error ? err : new Error("Failed to submit answer"));
    // Re-add answer to input on error for retry
    setAnswer(userAnswer);
  } finally {
    setIsSubmitting(false);
  }
}
```

### Partial Stream Display
The UI always shows whatever content was successfully received before the error occurred, ensuring users don't lose context even if the stream fails partway through.

## Usage Example

### Basic Answer Submission
```typescript
// In LearningCanvas component
async function handleSubmitAnswer() {
  if (!answer.trim() || !currentQuestion) return;

  const userAnswer = answer.trim();
  setAnswer(""); // Clear immediately
  setIsSubmitting(true);

  // Add user's answer to conversation
  addUserMessage(userAnswer);

  // Create streaming feedback placeholder
  const streamingMessageId = `f-${Date.now()}`;
  const streamingMessage: Message = {
    id: streamingMessageId,
    role: "assistant",
    type: "feedback",
    content: "",
    isStreaming: true,
    timestamp: new Date()
  };

  setMessages(prev => {
    const updated = [...prev, streamingMessage];
    persistMessages(updated);
    return updated;
  });

  // Call streaming endpoint
  const response = await fetch(`/api/courses/${courseId}/learn/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      phase: currentPhase,
      concept: currentConcept,
      userAnswer,
      questionData: currentQuestion
    })
  });

  // Process stream (see Stream Processing Details above)
  const reader = response.body.getReader();
  // ... (streaming logic)
}
```

### Rendering Messages
```typescript
// In MessageStream component
export function MessageStream({ messages, isLoading }) {
  return (
    <div className="overflow-y-auto">
      {messages.map(message => {
        switch (message.type) {
          case "question":
            return <QuestionMessage key={message.id} message={message} />;
          case "answer":
            return <AnswerMessage key={message.id} message={message} />;
          case "feedback":
            return <FeedbackMessage key={message.id} message={message} />;
          case "phase-transition":
            return <PhaseTransitionMessage key={message.id} message={message} />;
          default:
            throw new Error(`Unknown message type`);
        }
      })}

      {/* Loading indicator only if nothing is currently streaming */}
      {isLoading && !messages.some(msg => msg.isStreaming) && (
        <LoadingIndicator />
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
```

## Testing

### Manual Test Flow
1. Navigate to `/courses/{courseId}/learn` with existing course
2. Verify initial question loads from GET endpoint
3. Type answer and submit
4. Observe:
   - User message appears immediately
   - Feedback streams in with typing indicator
   - Score badge updates (may appear during or after text)
   - Progress bar animates to score percentage
   - Next question streams in after feedback
   - Auto-scroll keeps latest content visible
5. Test error scenarios:
   - Network failure during stream
   - Invalid course ID
   - Missing questionData

### Expected Behavior
- **Smooth streaming**: No visible lag between chunks
- **Auto-scroll**: Latest content always visible
- **Persistence**: Refresh page shows conversation history
- **Error recovery**: Partial content shown even on stream failure
- **Loading states**: Clear visual indicators during streaming
- **Typing indicators**: Pulsing animation during active streams
- **Score visualization**: Blue-to-green gradient based on 0-100% score

## Performance Considerations

### Message Trimming
```typescript
// Only keep last 50 messages in localStorage
function persistMessages(msgs: Message[]) {
  const trimmed = msgs.slice(-50);
  localStorage.setItem(getMessagesKey(courseId), JSON.stringify(trimmed));
}
```

### Streaming Accumulation
Feedback and questions accumulate in local variables (`accumulatedContent`, `accumulatedQuestion`) to minimize state updates, only updating the React state on each chunk to trigger re-renders for progressive display.

### Auto-scroll Optimization
Auto-scroll uses `scrollIntoView({ behavior: "smooth" })` which is hardware-accelerated and performs well even with frequent updates during streaming.

## Related Documentation
- Architecture: `.docs/plans/learn-endpoint-refactor.md` - Split endpoint design rationale
- API: `.docs/features/split-endpoint-architecture.doc.md` - Backend streaming implementation
- Types: `src/lib/learning/types.ts` - QuestionData, EvaluationData, Message types
- Requirements: `.docs/requirements/interactive-learning-requirements.md` - Learning system requirements
