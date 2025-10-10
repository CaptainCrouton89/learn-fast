# MessageStream Component

A chat-style message stream component for the conversational learning interface.

## Features

- **Message Types**: Questions, answers, feedback, and phase transitions
- **Auto-scroll**: Automatically scrolls to newest messages
- **Loading States**: Shows skeleton loading indicator
- **Responsive Design**: Mobile-friendly layout
- **Animations**: Smooth fade-in animations for new messages
- **Color-coded Scores**: Visual feedback based on comprehension (red < 40%, yellow 40-70%, green > 70%)

## Usage

```tsx
import { MessageStream, type Message } from "@/components/learning/message-stream";

function LearningInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return (
    <div className="h-screen">
      <MessageStream messages={messages} isLoading={isLoading} />
    </div>
  );
}
```

## Message Types

### Question Message
```typescript
{
  id: string;
  role: "assistant";
  type: "question";
  content: string;
  questionData: QuestionData;
  timestamp: Date;
}
```

### Answer Message
```typescript
{
  id: string;
  role: "user";
  type: "answer";
  content: string;
  timestamp: Date;
}
```

### Feedback Message
```typescript
{
  id: string;
  role: "assistant";
  type: "feedback";
  content: string;
  score: number; // 0-1 range
  timestamp: Date;
}
```

### Phase Transition Message
```typescript
{
  id: string;
  role: "system";
  type: "phase-transition";
  from: string;
  to: string;
  reason: string;
  timestamp: Date;
}
```

## Component Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `messages` | `Message[]` | Required | Array of conversation messages |
| `isLoading` | `boolean` | `false` | Shows loading indicator when true |

## Styling

The component uses:
- **shadcn/ui components**: Card, Badge, Skeleton
- **Tailwind CSS**: Following the project's blue/coral color scheme
- **Custom animations**: Fade-in animation defined in `globals.css`
- **Lucide icons**: MessageCircle, User, Sparkles, Trophy, ArrowRight

## Color Coding

Comprehension scores are color-coded:
- **Red (Destructive)**: Score < 40%
- **Yellow (Accent)**: Score 40-70%
- **Green (Chart-1)**: Score > 70%

## Layout

- **Question messages**: Left-aligned with assistant icon
- **Answer messages**: Right-aligned with user icon
- **Feedback messages**: Left-aligned with sparkles icon and score badge
- **Phase transitions**: Centered celebration card with trophy icon

## Integration with Learning Canvas

To integrate with the existing learning canvas:

1. Convert the current state-based UI to a message history
2. Add messages as the conversation progresses
3. Replace the current render logic with MessageStream
4. Maintain the message array in component state

See `message-stream.example.tsx` for a complete integration example.
