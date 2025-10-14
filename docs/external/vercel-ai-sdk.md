# Vercel AI SDK LLM Reference

**Version:** AI SDK 5.0+ (2025)
**Official Docs:** https://ai-sdk.dev/docs

## Installation

```bash
npm install ai @ai-sdk/openai @ai-sdk/react
```

## Critical Environment Variables

```bash
OPENAI_API_KEY=sk-...  # Required for OpenAI provider
```

## OpenAI Provider Setup

```typescript
import { openai } from '@ai-sdk/openai';
import { createOpenAI } from '@ai-sdk/openai';

// Default instance - reads OPENAI_API_KEY from env
const model = openai('gpt-4.1');

// Custom instance with explicit config
const customOpenAI = createOpenAI({
  apiKey: 'sk-...',              // Overrides env var
  baseURL: 'https://...',        // Custom endpoint (proxies, etc)
  organization: 'org-...',       // OpenAI organization ID
  project: 'proj_...',           // OpenAI project ID
  headers: { 'Custom': 'value' } // Additional headers
});

const model = customOpenAI('gpt-4.1');
```

**Critical:** Since AI SDK 5, the Responses API is used by default (not Chat API) unless you specify `'openai.chat'`.

### Available OpenAI Models

**Latest models (recommended):**
- `gpt-4.1` - Most capable standard model
- `gpt-4.1-mini` - Faster, more cost-effective
- `gpt-4.1-nano` - Smallest, fastest

**Reasoning models:**
- `gpt-5` - Most capable reasoning model
- `gpt-5-mini` - Faster reasoning
- `gpt-5-nano` - Lightweight reasoning

**Critical:** Do NOT use `temperature` or `maxTokens` parameters with OpenAI models. These models are pre-configured with optimal settings. Use default settings only.

## generateObject - Type-Safe Structured Output

```typescript
import { generateObject } from 'ai';
import { z } from 'zod';

const { object, finishReason, usage } = await generateObject({
  model: openai('gpt-4.1'),
  schema: z.object({
    recipe: z.object({
      name: z.string(),
      ingredients: z.array(z.string()),
      steps: z.array(z.string())
    })
  }),
  prompt: 'Generate a lasagna recipe',
  mode: 'auto',        // 'auto' | 'json' | 'tool' (default: 'auto')
  output: 'object',    // 'object' | 'array' | 'enum' | 'no-schema'
});

// object is typed based on your schema
console.log(object.recipe.name);
```

### Parameters

- `model`: LanguageModel - Required model instance
- `schema`: Zod schema | JSON Schema - Defines output structure
- `prompt`: string - Generation instruction
- `mode`: Generation strategy
  - `'auto'`: SDK chooses best method
  - `'json'`: JSON mode (faster, less reliable)
  - `'tool'`: Tool calling mode (slower, more reliable)
- `output`: Output type ('object' | 'array' | 'enum' | 'no-schema')

### Return Type

```typescript
{
  object: T,                    // Typed according to schema
  finishReason: string,         // 'stop' | 'length' | 'content-filter' | 'tool-calls' | 'error' | 'other' | 'unknown'
  usage: {
    promptTokens: number,
    completionTokens: number,
    totalTokens: number
  },
  toJsonResponse(): Response    // Converts to JSON Response object
}
```

### Error Handling

```typescript
import { NoObjectGeneratedError } from 'ai';

try {
  const { object } = await generateObject({ ... });
} catch (error) {
  if (error instanceof NoObjectGeneratedError) {
    console.error('Model failed to generate valid object');
    console.error('Raw text:', error.text);
    console.error('Response metadata:', error.response);
    console.error('Cause:', error.cause); // JSON parse error, etc
  }
}
```

**Critical:** NoObjectGeneratedError thrown when model fails to generate parsable/valid object.

## streamObject - Streaming Structured Output

```typescript
import { streamObject } from 'ai';

const { partialObjectStream, elementStream } = streamObject({
  model: openai('gpt-4.1'),
  schema: z.object({
    recipe: z.object({
      name: z.string(),
      ingredients: z.array(z.string()),
      steps: z.array(z.string())
    })
  }),
  prompt: 'Generate a lasagna recipe',
  output: 'object',    // 'object' | 'array'
});

// Stream partial objects as they're built
for await (const partialObject of partialObjectStream) {
  console.log(partialObject.recipe?.name); // May be undefined initially
}

// For arrays, stream individual elements
for await (const element of elementStream) {
  console.log(element); // Each array element as it completes
}
```

### Return Type

```typescript
{
  partialObjectStream: AsyncIterable<DeepPartial<T>>,  // Progressive object updates
  elementStream: AsyncIterable<ArrayElement<T>>,       // For output: 'array'
  textStream: AsyncIterable<string>,                   // Raw JSON text stream
  fullStream: AsyncIterable<Event>,                    // All event types
  object: Promise<T>,                                  // Resolves to final object
  usage: Promise<Usage>
}
```

## streamText - Server-Side Text Streaming

```typescript
import { streamText } from 'ai';
import { convertToModelMessages } from 'ai';

const result = streamText({
  model: openai('gpt-4.1'),
  messages: convertToModelMessages(messages), // Convert UI messages to model format
  system: 'You are a helpful assistant',     // Optional system prompt
  tools: { ... },                             // Tool definitions (see Tools section)
});

// Multiple streaming options:
const { textStream, fullStream } = result;

// Text-only stream
for await (const textPart of textStream) {
  process.stdout.write(textPart);
}

// Full event stream (includes tool calls, etc)
for await (const event of fullStream) {
  switch (event.type) {
    case 'text-delta': console.log(event.textDelta); break;
    case 'tool-call': console.log(event.toolCall); break;
    case 'tool-result': console.log(event.toolResult); break;
  }
}
```

### Next.js Route Handler Responses

```typescript
// Route: app/api/chat/route.ts
export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = streamText({
    model: openai('gpt-4.1'),
    messages: convertToModelMessages(messages),
  });

  // For useChat hook (recommended for chat apps)
  return result.toUIMessageStreamResponse();

  // For raw data stream (supports custom data)
  return result.toDataStreamResponse();

  // For simple text stream (text only, no tools)
  return result.toTextStreamResponse();
}
```

**Critical Response Methods:**
- `toUIMessageStreamResponse()`: Use with `useChat` - supports tools, messages, etc
- `toDataStreamResponse()`: Custom data streaming with SSE protocol
- `toTextStreamResponse()`: Simple text-only streaming

### Return Type

```typescript
{
  textStream: AsyncIterable<string>,
  fullStream: AsyncIterable<Event>,
  text: Promise<string>,              // Resolves to complete text
  usage: Promise<Usage>,
  finishReason: Promise<string>,
  toUIMessageStreamResponse(): Response,
  toDataStreamResponse(): Response,
  toTextStreamResponse(): Response
}
```

## useChat - React Chat Hook

```typescript
'use client';
import { useChat } from '@ai-sdk/react';

const {
  messages,        // UIMessage[] - all conversation messages
  input,           // string - current input value (REMOVED in AI SDK 5)
  handleSubmit,    // REMOVED in AI SDK 5 - use sendMessage instead
  sendMessage,     // (message: string | CreateUIMessage) => void
  status,          // 'ready' | 'submitted' | 'streaming' | 'error'
  error,           // Error | undefined
  stop,            // () => void - stop streaming
  regenerate,      // (options?: { messageId?: string }) => void
  addToolResult,   // (options: ToolResultOptions) => void
} = useChat({
  api: '/api/chat',                   // Default route (optional)
  id: 'chat-1',                       // Unique chat identifier
  initialMessages: [],                // Starting messages
  body: { userId: '123' },           // Extra data sent to API
  headers: { 'X-Custom': 'value' },  // Custom headers
  credentials: 'same-origin',        // Request credentials
  streamProtocol: 'data',            // 'data' | 'text' (default: 'data')

  onFinish: ({ message, finishReason, usage }) => {
    console.log('Stream finished:', message);
  },

  onError: (error) => {
    console.error('Chat error:', error);
  },

  onToolCall: ({ toolCall }) => {
    console.log('Tool called:', toolCall);
  },

  sendAutomaticallyWhen: ({ messages }) => {
    // Auto-send when condition met
    return messages.length > 0;
  },

  experimental_throttle: 50,         // Throttle updates (ms)
});

// AI SDK 5 Usage (no input/handleSubmit)
<form onSubmit={(e) => {
  e.preventDefault();
  const formData = new FormData(e.currentTarget);
  const input = formData.get('message') as string;
  sendMessage({ role: 'user', content: input });
}}>
  <input name="message" />
  <button type="submit">Send</button>
</form>

{messages.map(m => (
  <div key={m.id}>
    <strong>{m.role}:</strong> {m.content}
  </div>
))}
```

### UIMessage Type

```typescript
interface UIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolInvocations?: ToolInvocation[];
  createdAt?: Date;
}
```

### Critical Callback Parameters

```typescript
onFinish: (options: {
  message: UIMessage,
  finishReason: 'stop' | 'length' | 'content-filter' | 'tool-calls' | 'error' | 'other',
  usage: { promptTokens: number, completionTokens: number, totalTokens: number }
}) => void

onError: (error: Error) => void

onToolCall: ({ toolCall: ToolCall }) => void
```

**Breaking Change AI SDK 5:** `useChat` no longer manages `input` state or provides `handleSubmit`. You must manage form state yourself and use `sendMessage()`.

## Tool Calling - Function Execution

```typescript
import { tool } from 'ai';
import { z } from 'zod';

const weatherTool = tool({
  description: 'Get weather for a location',  // Influences model's tool selection

  parameters: z.object({
    location: z.string().describe('City name'),  // .describe() helps model
    unit: z.enum(['celsius', 'fahrenheit']).default('celsius')
  }),

  execute: async ({ location, unit }) => {
    // Tool implementation - must return JSON-serializable data
    const temp = 72 + Math.floor(Math.random() * 21) - 10;
    return {
      location,
      temperature: temp,
      unit
    };
  }
});

// Use in streamText or generateText
const result = streamText({
  model: openai('gpt-4.1'),
  prompt: 'What is the weather in Paris?',
  tools: {
    weather: weatherTool,
    // Multiple tools supported
  },
  maxSteps: 5,  // Enable multi-step tool calling (critical for complex tasks)
});
```

### Tool Definition Structure

```typescript
tool({
  description?: string,           // Optional but recommended - guides model
  parameters: ZodSchema,          // Zod schema for inputs
  execute?: async (args) => any   // Optional execution function
})
```

**Critical:** Use `.describe()` on Zod fields to guide model's tool usage:

```typescript
z.object({
  location: z.string().describe('The city and state, e.g. San Francisco, CA'),
  days: z.number().describe('Number of days for forecast (1-10)')
})
```

### Multi-Step Tool Calling

```typescript
import { streamText } from 'ai';

const result = streamText({
  model: openai('gpt-4.1'),
  prompt: 'Get weather for Paris and convert to Fahrenheit',
  tools: {
    getWeather: tool({ ... }),
    convertTemperature: tool({ ... })
  },
  maxSteps: 5,  // Allow multiple tool call rounds
});

// Access tool calls and results
for await (const event of result.fullStream) {
  if (event.type === 'tool-call') {
    console.log('Tool called:', event.toolName, event.args);
  }
  if (event.type === 'tool-result') {
    console.log('Tool result:', event.result);
  }
}
```

**Critical:** Set `maxSteps` > 1 to enable multi-step tool calling. Default is 1.

### Tool Call Events

```typescript
// fullStream event types
type Event =
  | { type: 'text-delta', textDelta: string }
  | { type: 'tool-call', toolName: string, args: any, toolCallId: string }
  | { type: 'tool-result', toolName: string, result: any, toolCallId: string }
  | { type: 'finish', finishReason: string, usage: Usage }
```

## Next.js App Router Integration Pattern

```typescript
// app/api/chat/route.ts
import { streamText, convertToModelMessages, tool } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';

export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = streamText({
    model: openai('gpt-4.1'),
    system: 'You are a helpful assistant',
    messages: convertToModelMessages(messages),
    tools: {
      weather: tool({
        description: 'Get weather for location',
        parameters: z.object({
          location: z.string()
        }),
        execute: async ({ location }) => {
          // Your tool logic
          return { temp: 72, location };
        }
      })
    },
    maxSteps: 5,
  });

  return result.toUIMessageStreamResponse();
}
```

```typescript
// app/page.tsx
'use client';
import { useChat } from '@ai-sdk/react';

export default function Chat() {
  const { messages, sendMessage, status } = useChat();

  return (
    <div>
      {messages.map(m => (
        <div key={m.id}>
          <strong>{m.role}:</strong>
          <p>{m.content}</p>
          {m.toolInvocations?.map(tool => (
            <div key={tool.toolCallId}>
              Tool: {tool.toolName}
              Result: {JSON.stringify(tool.result)}
            </div>
          ))}
        </div>
      ))}

      <form onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        sendMessage({
          role: 'user',
          content: formData.get('message') as string
        });
        e.currentTarget.reset();
      }}>
        <input name="message" disabled={status === 'streaming'} />
        <button type="submit">Send</button>
      </form>
    </div>
  );
}
```

## Non-Obvious Behaviors

### 1. convertToModelMessages Required
**Critical:** `useChat` uses UIMessage format. Server-side `streamText` needs ModelMessage format. Always convert:

```typescript
import { convertToModelMessages } from 'ai';
messages: convertToModelMessages(messages)
```

### 2. Stream Protocol Mismatch Errors
If you see "Failed to parse stream string. No separator found":
- Frontend `streamProtocol` must match backend response method
- `toTextStreamResponse()` requires `streamProtocol: 'text'` in useChat
- `toUIMessageStreamResponse()` and `toDataStreamResponse()` use `streamProtocol: 'data'` (default)

### 3. Tools Require maxSteps
Multi-step tool calling ONLY works if `maxSteps > 1`. Single tool calls work with default `maxSteps: 1`.

### 4. Schema Validation Strictness
`mode: 'tool'` is more reliable for complex schemas but slower. `mode: 'json'` is faster but may fail validation more often. `mode: 'auto'` chooses based on model capabilities.

### 5. Environment Variable Naming
OpenAI provider looks for `OPENAI_API_KEY` (not `OPENAI_KEY` or `OPENAI_SECRET_KEY`).

### 6. Zod 3 vs Zod 4
AI SDK 5 supports both Zod 3 and Zod 4. Use Zod 4 for new projects. Import from `zod` package normally.

### 7. Server-Sent Events (SSE)
AI SDK 5 uses SSE for streaming (not custom protocol). Provides keep-alive pings, reconnect capabilities, and better caching.

### 8. No Input State in useChat (AI SDK 5)
Breaking change: `useChat` no longer provides `input` or `handleSubmit`. You must manage form state yourself and call `sendMessage()`.

## Common Errors

### NoObjectGeneratedError
```typescript
// Cause: Model failed to generate valid object matching schema
// Fix: Simplify schema, use mode: 'tool', or improve prompt
```

### "Invalid schema for function"
```typescript
// Cause: Zod schema too complex for model's tool calling
// Fix: Simplify nested objects, avoid recursive schemas
```

### "Stream protocol mismatch"
```typescript
// Cause: Frontend streamProtocol doesn't match backend response
// Fix: Use toUIMessageStreamResponse() with streamProtocol: 'data' (default)
//      OR toTextStreamResponse() with streamProtocol: 'text'
```

### Tool not executing
```typescript
// Cause: Missing execute function or maxSteps too low
// Fix: Add execute function to tool, set maxSteps > 1 for multi-step
```

## Type Imports

```typescript
import type {
  LanguageModel,
  UIMessage,
  CreateUIMessage,
  ToolInvocation,
  Usage,
  FinishReason
} from 'ai';

import type { NoObjectGeneratedError } from 'ai';
```

## Version Notes

- **AI SDK 5.0+** (January 2025): Breaking changes to `useChat` (no input/handleSubmit), SSE streaming, Responses API default
- **Zod 4 support** added in AI SDK 5
- **OpenAI provider** uses Responses API by default (not Chat API) in AI SDK 5
