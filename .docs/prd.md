# LearnFast - Product Requirements Document

## Document Control
- **Version**: 1.1
- **Last Updated**: October 9, 2025
- **Owner**: Development Team
- **Status**: Draft
- **Stakeholders**: Product Owner, Development Team, Target Users

---

## Executive Summary

### Problem Statement
Traditional learning methods are inefficient and one-size-fits-all. Students and professionals waste time with generic courses that don't adapt to their existing knowledge, available time, or learning goals. Current platforms force users through predetermined paths regardless of their background, making it difficult to quickly master specific topics or fill knowledge gaps. Additionally, learners struggle to consolidate information from diverse sources like PDFs, articles, and videos into a cohesive learning experience. Most critically, traditional approaches fail to optimize for long-term retention through evidence-based spaced repetition techniques.

The cost of inefficient learning is significant: delayed skill acquisition, incomplete understanding, abandoned courses, and rapid knowledge decay. People need a way to rapidly transform any content into personalized, interactive learning experiences that adapt to their schedule, depth requirements, and individual memory patterns for optimal retention.

### Solution Overview
LearnFast is an AI-powered adaptive learning platform that transforms raw content into personalized, interactive courses with sophisticated spaced repetition. Users can upload documents, paste text, or provide URLs, and the system generates concept-based learning paths tailored to their time constraints and mastery goals. The platform uses OpenAI's advanced language models through the Vercel AI SDK to create dynamic courses that teach through conversation, assess understanding through interactive exercises, and optimize retention through SM-2 algorithm-based flashcard scheduling.

What makes this approach unique is the combination of complete personalization with memory science: courses are generated on-demand based on user-provided content, then delivered through a sophisticated spaced repetition system that tracks individual item mastery, adapts review intervals based on performance, and ensures long-term retention. The AI tutor doesn't just teach—it remembers how you learn and optimizes the schedule for maximum retention efficiency.

### Success Metrics
- **Primary KPI**: Course Completion Rate - Target: >70% - Indicates effective engagement and learning design
- **Secondary KPIs**:
  - Average Learning Time Reduction: 40% compared to traditional methods - Validates efficiency gains
  - Knowledge Retention Rate: >85% on follow-up assessments - Ensures actual learning occurs
  - Long-term Retention: >80% recall after 30 days - Validates spaced repetition effectiveness
  - Average Flashcard Accuracy: >75% on mature items - Shows mastery progression
  - User Engagement Time: >30 minutes per session - Shows sustained interaction
  - Course Generation Success Rate: >95% - Technical reliability metric
- **Success Criteria**: Users can master new topics 40% faster than traditional methods while maintaining >85% retention rates and >80% recall after 30 days through optimized spaced repetition

### Strategic Alignment
- **Business Goal**: Democratize accelerated learning through AI personalization
- **User Value**: Save time, learn efficiently, and retain knowledge better through adaptive AI tutoring
- **Market Context**: Positioned between generic MOOCs (Coursera, Udemy) and expensive personal tutoring, offering personalized learning at scale

---

## User Research & Context

### Target Users

#### Primary Persona: Self-Directed Learner
- **Who**: Students and professionals (18-45) seeking to acquire new skills quickly
- **Goals**: Master specific topics efficiently, fill knowledge gaps, prepare for exams/interviews
- **Pain Points**: Generic courses waste time on known concepts, difficult to find courses matching exact needs, hard to learn from scattered resources
- **Behaviors**: Currently use YouTube, documentation, and multiple course platforms simultaneously
- **Technical Proficiency**: Intermediate to Advanced
- **Usage Frequency**: Daily during active learning periods

#### Secondary Persona: Knowledge Worker
- **Who**: Professionals needing to quickly understand new domains for work
- **Goals**: Rapidly comprehend technical documentation, understand new frameworks/tools, stay current with industry changes
- **Pain Points**: No time for full courses, need targeted learning for specific projects, information overload from various sources
- **Behaviors**: Currently read documentation, Stack Overflow, and technical blogs

### User Research Findings
- **Research Method 1**: Market Analysis
  - **Key Finding**: 67% of online learners abandon courses due to irrelevant content
  - **Evidence**: Industry reports show average MOOC completion rate is only 3-6%
  - **Implications**: Personalization and relevance are critical for engagement

- **Research Method 2**: Competitor Analysis
  - **Key Finding**: No existing platform combines content ingestion with AI course generation
  - **Evidence**: Current tools either provide fixed courses or simple Q&A without structure
  - **Implications**: Significant opportunity for differentiation through dynamic generation

### Competitive Analysis
| Competitor | Strengths | Weaknesses | Differentiator |
|------------|-----------|------------|----------------|
| Coursera/Udemy | Large course library, professional content | Generic, one-size-fits-all, expensive | We generate personalized courses from any content |
| Khan Academy | Free, well-structured, good pedagogy | Limited topics, fixed curriculum | We adapt to user's time and depth preferences |
| ChatGPT | Can answer any question, free-form learning | No structure, no progress tracking, no curriculum | We provide structured courses with progress tracking |
| Anki/Spaced Repetition | Good for memorization, proven technique | Only memorization, no conceptual learning | We combine understanding with retention |

---

## Product Vision & Scope

### Product Vision
LearnFast will revolutionize how people learn by making AI tutoring as personalized as a private instructor but as accessible as a web app. Users will simply describe what they want to learn or provide their study materials, and within seconds have a complete, interactive course tailored to their exact needs. The platform will adapt in real-time to each learner's pace and understanding, ensuring no time is wasted and every concept is mastered. Learning will become a conversation, not a lecture.

### In Scope (v1.0)
1. **Content Ingestion**
   - File upload (PDF, text files)
   - Raw text input
   - URL content extraction
   - Topic description input

2. **AI Course Generation**
   - Structured course.json generation via Vercel AI SDK
   - Module and lesson hierarchy
   - Adaptive depth based on user preferences
   - Time-aware course planning

3. **Interactive Learning**
   - Conversational AI teaching
   - Interactive Q&A exercises
   - Progress tracking per course
   - Resume from last position

4. **Course Management**
   - Directory-based organization
   - Course creation, deletion, archiving
   - Progress persistence
   - Module-specific focus/study

5. **User Experience**
   - Quick onboarding tutorial
   - Responsive web interface
   - Real-time interactions
   - Loading states and progress indicators

### Out of Scope (v1.0)
- **Video content**: Complexity of video processing and storage - deferred to v2
- **Mobile native app**: Web-first approach for faster iteration - future consideration
- **Social features**: Focus on individual learning first - potential v2 feature
- **Multi-language support**: English-only initially for quality control
- **Offline mode**: Requires significant architecture changes - v2 consideration
- **Content creation tools**: Users provide content, not create it - potential future feature

### Future Considerations (v2.0+)
- **Video integration**: Process and learn from video content
- **Collaborative learning**: Study groups and shared courses
- **Mobile apps**: Native iOS/Android applications
- **Advanced analytics**: Learning pattern analysis and optimization
- **Content marketplace**: Share and discover community courses
- **API access**: Integrate with other learning platforms

---

## User Experience Requirements

### User Stories

#### Epic 1: Course Creation and Setup

**Story 1.1**: Create Course from Materials
- **As a** learner with existing study materials
- **I want to** upload my documents and have them transformed into a course
- **So that** I can learn systematically from my collected resources
- **Acceptance Criteria**:
  - [ ] Can upload multiple PDFs up to 50MB each
  - [ ] Can paste text content up to 100,000 characters
  - [ ] Can provide multiple URLs for content extraction
  - [ ] System generates structured course within 30 seconds
  - [ ] Can specify learning depth (overview/standard/comprehensive)
  - [ ] Can specify available time (hours/days/weeks)
- **Priority**: Critical
- **Effort Estimate**: L

**Story 1.2**: Create Course from Topic
- **As a** learner without materials
- **I want to** describe what I want to learn and have a course generated
- **So that** I can start learning immediately without gathering resources
- **Acceptance Criteria**:
  - [ ] Can describe topic in natural language
  - [ ] AI asks clarifying questions about scope and prerequisites
  - [ ] Can specify prior knowledge level
  - [ ] Course generated includes comprehensive curriculum
- **Priority**: Critical
- **Effort Estimate**: M

#### Epic 2: Learning Experience

**Story 2.1**: Interactive Learning Session
- **As a** student in a course
- **I want to** learn through conversation with an AI tutor
- **So that** I can understand concepts at my own pace
- **Acceptance Criteria**:
  - [ ] AI presents material conversationally
  - [ ] Can ask questions at any time
  - [ ] AI adapts explanations based on my responses
  - [ ] Progress automatically saved after each interaction
  - [ ] Can pause and resume anytime
- **Priority**: Critical
- **Effort Estimate**: L

**Story 2.2**: Practice and Assessment
- **As a** learner
- **I want to** test my understanding through exercises
- **So that** I can verify I've mastered the material
- **Acceptance Criteria**:
  - [ ] Interactive Q&A exercises after each concept
  - [ ] Immediate feedback on answers
  - [ ] Explanations for incorrect answers
  - [ ] Can retry questions or move forward
  - [ ] Progress tracked and displayed
- **Priority**: High
- **Effort Estimate**: M

#### Epic 3: Course Management

**Story 3.1**: Organize Courses
- **As a** user with multiple courses
- **I want to** organize them in directories
- **So that** I can manage my learning efficiently
- **Acceptance Criteria**:
  - [ ] Can create nested directories
  - [ ] Can move courses between directories
  - [ ] Can rename courses and directories
  - [ ] Can search courses by name
  - [ ] Can filter by completion status
- **Priority**: Medium
- **Effort Estimate**: M

**Story 3.2**: Track Progress
- **As a** learner
- **I want to** see my progress across courses
- **So that** I know what I've completed and what remains
- **Acceptance Criteria**:
  - [ ] Visual progress indicators per course
  - [ ] Module-level completion tracking
  - [ ] Time spent per course
  - [ ] Last accessed timestamps
  - [ ] Overall completion percentage
- **Priority**: High
- **Effort Estimate**: S

### User Flows

#### Flow 1: First-Time User Onboarding
**Trigger**: User signs up and logs in for the first time
**Frequency**: Once per user

1. **Welcome Screen**
   - User Action: Views welcome message
   - System Response: Shows brief platform overview
   - UI State: Modal overlay with illustrations
   - Error Handling: Can dismiss and access later

2. **Quick Tutorial**
   - User Action: Clicks "Get Started"
   - System Response: Shows interactive tutorial
   - UI State: Highlighted UI elements with tooltips
   - Error Handling: Can skip at any time

3. **First Course Creation**
   - User Action: Clicks "Create First Course"
   - System Response: Opens course creation wizard
   - UI State: Step-by-step guided process
   - Success Outcome: Course generated and learning begins

**Alternative Paths**:
- **Path A**: User skips tutorial → Goes directly to dashboard
- **Path B**: User has materials ready → Uploads immediately

**Exit Points**:
- Skip tutorial button
- Dashboard navigation
- Logout

#### Flow 2: Course Generation from Content
**Trigger**: User clicks "New Course" button
**Frequency**: Multiple times per user

1. **Content Input**
   - User Action: Uploads files/pastes text/enters URLs
   - System Response: Validates and processes input
   - UI State: Upload interface with progress indicators
   - Error Handling: Show specific errors for invalid files/URLs

2. **Preference Selection**
   - User Action: Selects depth level and time availability
   - System Response: Shows estimated course duration
   - UI State: Interactive selection cards
   - Error Handling: Defaults to standard if not selected

3. **AI Clarification**
   - User Action: Answers clarifying questions from AI
   - System Response: Refines course structure based on answers
   - UI State: Chat-like interface for Q&A
   - Error Handling: Can skip questions for default behavior

4. **Course Generation**
   - User Action: Confirms generation
   - System Response: Generates course.json via AI
   - UI State: Loading animation with progress updates
   - Success Outcome: Course ready, auto-saves, begins first lesson

**Alternative Paths**:
- **Path A**: Generation fails → Show error, allow retry
- **Path B**: User cancels → Return to dashboard

**Exit Points**:
- Cancel button during generation
- Navigate away (auto-saves draft)
- Generation complete

### UI/UX Requirements

#### Design Principles
1. **Conversational**: Interface feels like talking to a tutor, not using software
2. **Minimal Cognitive Load**: One concept at a time, clear progression
3. **Instant Feedback**: All actions have immediate, clear responses

#### Key Screens/Views

**Screen 1: Dashboard**
- **Purpose**: Central hub for all courses and navigation
- **Key Elements**:
  - Course grid/list with progress indicators
  - "New Course" prominent CTA button
  - Directory tree sidebar
  - Search and filter bar
  - Recent activity section
- **User Actions**:
  - Create new course
  - Resume existing course
  - Organize courses in directories
  - Delete/archive courses
- **Navigation**: Primary landing after login
- **Responsive Behavior**: Grid collapses to list on mobile, sidebar becomes drawer

**Screen 2: Learning Interface**
- **Purpose**: Main learning environment
- **Key Elements**:
  - Chat-like message interface
  - Course outline sidebar (collapsible)
  - Progress bar at top
  - Module navigation
  - Input field for responses
- **User Actions**:
  - Read AI explanations
  - Ask questions
  - Answer exercises
  - Navigate modules
  - Pause/resume session
- **Navigation**: Accessed from course selection, exit to dashboard
- **Responsive Behavior**: Sidebar hidden by default on mobile, swipe to reveal

**Screen 3: Course Creation Wizard**
- **Purpose**: Guide users through course generation
- **Key Elements**:
  - Multi-step form
  - File upload dropzone
  - Text input area
  - URL input field
  - Preference selectors (cards)
  - Generation progress indicator
- **User Actions**:
  - Upload/input content
  - Select preferences
  - Answer AI questions
  - Start generation
- **Navigation**: Modal or full-page from dashboard
- **Responsive Behavior**: Stack elements vertically on mobile

#### Interaction Patterns
- **Forms**: Real-time validation, inline errors, disabled submit until valid
- **Loading States**: Skeleton screens for content, spinners for actions, progress bars for generation
- **Empty States**: Friendly messages with clear CTAs to create first course
- **Error States**: Toast notifications for non-critical, inline for form errors, full-page for critical
- **Success Feedback**: Toast notifications, progress updates, completion animations
- **Navigation**: Persistent top nav, breadcrumbs in learning interface, clear back buttons

#### Accessibility Requirements
- **WCAG Level**: AA
- **Keyboard Navigation**: Full keyboard support, visible focus indicators
- **Screen Reader Support**: ARIA labels, semantic HTML, announce dynamic changes
- **Color Contrast**: 4.5:1 minimum for normal text, 3:1 for large text
- **Focus Management**: Logical tab order, focus trapped in modals
- **Alternative Text**: All images and icons have descriptive text

---

## Functional Requirements

### Core Features

#### Feature 1: Content Ingestion & Processing

**Description**: System accepts various content formats and extracts text for course generation

**Requirements**:
- **FR-1.1** [MUST]: The system MUST accept PDF uploads up to 50MB per file
  - **Rationale**: PDFs are the most common format for educational materials
  - **Success Criteria**: PDF text extraction completes within 10 seconds

- **FR-1.2** [MUST]: The system MUST process raw text input up to 100,000 characters
  - **Rationale**: Allows users to paste content from various sources
  - **Success Criteria**: Text processing completes immediately

- **FR-1.3** [MUST]: The system MUST extract content from provided URLs
  - **Rationale**: Many learning resources are web-based
  - **Success Criteria**: URL content extraction within 15 seconds

- **FR-1.4** [SHOULD]: The system SHOULD handle multiple files/URLs in single course creation
  - **Rationale**: Courses often require multiple source materials
  - **Success Criteria**: Can process up to 10 sources simultaneously

**Business Rules**:
- PDF text extraction only (images ignored in v1)
- URLs must be publicly accessible (no authentication required)
- Content must be primarily text-based
- Combined content limit of 500,000 characters per course

**Edge Cases**:
- **Case**: Corrupted PDF → **Handling**: Show error, allow other files to process
- **Case**: URL timeout → **Handling**: Retry once, then skip with warning
- **Case**: Non-English content → **Handling**: Attempt processing with warning about quality

#### Feature 2: AI Course Generation

**Description**: Generates structured course curriculum using Vercel AI SDK and OpenAI

**Requirements**:
- **FR-2.1** [MUST]: The system MUST generate structured course.json via generateObject
  - **Rationale**: Structured data ensures consistent course format
  - **Success Criteria**: Valid JSON generated in 95% of attempts

- **FR-2.2** [MUST]: The system MUST adapt course depth based on user preference
  - **Rationale**: Different users need different levels of detail
  - **Success Criteria**: Overview/Standard/Comprehensive modes produce appropriately sized courses

- **FR-2.3** [MUST]: The system MUST adjust course length for time constraints
  - **Rationale**: Users have varying time availability
  - **Success Criteria**: Course fits within specified timeframe ±20%

- **FR-2.4** [SHOULD]: The system SHOULD ask clarifying questions before generation
  - **Rationale**: Better understanding produces better courses
  - **Success Criteria**: 2-3 relevant questions asked based on input

**Business Rules**:
- Course must have minimum 3 modules
- Each module must have 2-10 lessons
- Generation timeout after 60 seconds
- Failed generation allows retry with modified parameters

**Edge Cases**:
- **Case**: Insufficient content for course → **Handling**: Suggest adding more materials or generate condensed version
- **Case**: API rate limit → **Handling**: Queue generation, notify user of delay
- **Case**: Conflicting content → **Handling**: Generate course noting discrepancies

#### Feature 3: Interactive Learning System

**Description**: AI tutor teaches content and assesses understanding through conversation

**Requirements**:
- **FR-3.1** [MUST]: The system MUST maintain conversation context per session
  - **Rationale**: Coherent teaching requires memory of previous exchanges
  - **Success Criteria**: AI references previous responses appropriately

- **FR-3.2** [MUST]: The system MUST provide interactive exercises
  - **Rationale**: Active learning improves retention
  - **Success Criteria**: At least one exercise per lesson

- **FR-3.3** [MUST]: The system MUST grade responses and provide feedback
  - **Rationale**: Users need to know if they understand correctly
  - **Success Criteria**: Feedback provided within 2 seconds

- **FR-3.4** [MUST]: The system MUST save progress automatically
  - **Rationale**: Users should never lose progress
  - **Success Criteria**: Progress saved after each interaction

**Business Rules**:
- Responses evaluated on conceptual understanding, not exact wording
- Users can ask for clarification unlimited times
- Can skip exercises but marked as incomplete
- Progress includes both completion and performance metrics

#### Feature 4: Spaced Repetition Learning System

**Description**: Implements SM-2 algorithm for optimal memory retention through adaptive flashcard scheduling across multiple learning phases

**Requirements**:
- **FR-4.1** [MUST]: System MUST track individual item mastery using ease factors
  - **Rationale**: Personalized review intervals improve retention based on individual performance
  - **Success Criteria**: Each flashcard item maintains separate ease factor (1.3-2.5) and interval tracking

- **FR-4.2** [MUST]: System MUST adapt review intervals based on comprehension scores
  - **Rationale**: SM-2 algorithm optimizes learning efficiency through scientifically-proven spacing
  - **Success Criteria**: Successful recalls increase interval exponentially, failures reset to position 1

- **FR-4.3** [MUST]: System MUST support multiple learning phases with phase-specific strategies
  - **Rationale**: Different phases (initialization, high-level, concept-learning, memorization, drawing-connections) require different teaching approaches
  - **Success Criteria**: Smooth transitions between phases based on performance thresholds

- **FR-4.4** [SHOULD]: System SHOULD ask special questions for deeper understanding
  - **Rationale**: Elaboration questions (why/how), connection questions (relate concepts), and application questions (real scenarios) improve retention beyond rote memorization
  - **Success Criteria**: Strategic special questions appear for max 20% of total interactions, triggered by high-mastery items or synthesis opportunities

- **FR-4.5** [MUST]: System MUST evaluate comprehension on 0-1 scale
  - **Rationale**: Granular scoring allows precise interval adjustments
  - **Success Criteria**: AI evaluates responses considering correctness, completeness, and understanding depth

- **FR-4.6** [SHOULD]: System SHOULD prioritize due items in learning queue
  - **Rationale**: Reviewing at optimal intervals maximizes retention efficiency
  - **Success Criteria**: Items presented in order of: overdue > due today > upcoming, with random sampling from same-interval groups

**Business Rules**:
- Ease factor range: 1.3 (difficult) to 2.5 (easy)
- Comprehension score determines interval adjustment:
  - Score ≥ 0.8: Increase interval by ease factor
  - Score 0.4-0.8: Repeat at current interval
  - Score < 0.4: Reset to position 1
- Minimum interval: 1 position, maximum unlimited
- Special questions: max 20% of total interactions, never consecutive
- Phase transitions occur when phase mastery ≥ 0.8
- Items tracked separately: high-level topics, memorization items, connection scenarios

**Edge Cases**:
- **Case**: All items overdue → **Handling**: Prioritize by longest overdue first
- **Case**: No items due → **Handling**: Present new items or advance learning phase
- **Case**: Perfect scores consistently → **Handling**: Trigger special questions for deeper understanding
- **Case**: Repeatedly failing item → **Handling**: Ease factor bottoms at 1.3, suggest concept review

#### Feature 5: Course Management

**Description**: Organization and tracking of multiple courses

**Requirements**:
- **FR-5.1** [MUST]: The system MUST support directory-based organization
  - **Rationale**: Users need to organize many courses
  - **Success Criteria**: Unlimited nested directories supported

- **FR-5.2** [MUST]: The system MUST track progress per course
  - **Rationale**: Users need to know their learning status
  - **Success Criteria**: Progress accurate to latest interaction

- **FR-5.3** [MUST]: The system MUST support course deletion
  - **Rationale**: Users need to manage storage and relevance
  - **Success Criteria**: Soft delete with recovery option for 30 days

- **FR-5.4** [SHOULD]: The system SHOULD support course search and filtering
  - **Rationale**: Finding courses becomes difficult with many items
  - **Success Criteria**: Search by name, filter by status/date

### Data Requirements

#### Data Models

**Entity 1: User**
```typescript
interface User {
  id: string;                    // UUID, primary key
  email: string;                 // Unique, from Supabase Auth
  name: string;                  // Display name
  createdAt: Date;              // Account creation
  lastLoginAt: Date;            // Last activity
  preferences: {
    defaultDepth: 'overview' | 'standard' | 'comprehensive';
    defaultTimeframe: 'hours' | 'days' | 'weeks';
    tutorialCompleted: boolean;
  };
}
```

**Entity 2: Course**
```typescript
interface Course {
  id: string;                    // UUID, primary key
  userId: string;                // Foreign key to User
  name: string;                  // Course title
  description: string;           // Brief description
  directoryPath: string;         // Folder organization path
  courseData: CourseJSON;        // Structured course content
  metadata: {
    sourceType: 'upload' | 'url' | 'text' | 'description';
    sources: string[];           // Original source references
    depth: 'overview' | 'standard' | 'comprehensive';
    estimatedHours: number;
    generatedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;              // Soft delete
}
```

**Entity 3: CourseProgress**
```typescript
interface CourseProgress {
  id: string;                    // UUID, primary key
  userId: string;                // Foreign key to User
  courseId: string;              // Foreign key to Course
  currentPhase: 'initialization' | 'high-level' | 'concept-learning' | 'memorization' | 'drawing-connections';
  currentConcept?: string;       // Current concept being learned
  conceptsProgress: Record<string, ConceptProgressTracking>;  // Per-concept spaced repetition tracking
  sessionMemory: {               // AI conversation context
    messages: Message[];
    conversationHistory: ConversationEntry[];
  };
  performance: {
    comprehensionScores: number[];  // History of 0-1 scores
    timeSpent: number;           // Minutes
    flashcardAccuracy: number;   // Overall accuracy percentage
  };
  lastAccessedAt: Date;
  startedAt: Date;
  completedAt?: Date;
}

// Supporting type for spaced repetition tracking
interface ConceptProgressTracking {
  highLevelItems: FlashcardItem[];
  memorizationItems: FlashcardItem[];
  connectionsScenarios: FlashcardItem[];
  phaseMastery: number;          // 0-1 score for phase completion
  lastReviewedAt: Date;
}

interface FlashcardItem {
  id: string;
  content: string;
  easeFactor: number;            // 1.3 to 2.5
  interval: number;              // Positions until next review
  position: number;              // Current position in queue
  lastReviewed: Date;
  comprehensionHistory: number[]; // Recent scores
}
```

**Entity 4: CourseJSON Structure**
```typescript
interface CourseJSON {
  name: string;
  description: string;
  concepts: Array<{
    name: string;
    'high-level': string[];      // High-level topics/principles to understand
    memorize: {
      fields: string[];          // Domain-specific field names (e.g., "term", "definition")
      items: string[];           // Items to memorize (e.g., "JavaScript:A programming language")
    };
  }>;
  'drawing-connections': string[];  // Scenarios requiring synthesis across concepts
  metadata: {
    version: string;
    generatedBy: string;
    totalEstimatedHours: number;
    conceptCount: number;
    totalFlashcardItems: number;
  };
}
```

#### Data Validation Rules
- **Email**: Valid email format, unique per user
- **Course name**: 1-200 characters, required
- **Directory path**: Valid path format, max 10 levels deep
- **File uploads**: PDF only, max 50MB per file
- **Text input**: Max 100,000 characters
- **URLs**: Valid HTTP/HTTPS format, accessible
- **Ease Factor**: Must be between 1.3 and 2.5
- **Comprehension Score**: Must be between 0 and 1
- **Interval**: Must be positive integer ≥ 1
- **Learning Phase**: Must be one of: initialization, high-level, concept-learning, memorization, drawing-connections

#### Data Retention & Privacy
- **Retention Period**: User data retained while account active + 90 days
- **Deletion Policy**: Soft delete for 30 days, then permanent deletion
- **PII Handling**: Email encrypted at rest, no PII in course content
- **Data Export**: Users can export all courses as JSON
- **Right to Deletion**: Full account deletion on request

### API Requirements

#### Endpoint 1: Create Course
```
POST /api/courses/generate
```

**Purpose**: Generate new course from user content

**Authentication**: Required - JWT Bearer token

**Request**:
```typescript
{
  name: string;                  // Course name
  contentType: 'upload' | 'url' | 'text' | 'description';
  content: string | File[];      // Raw content or file references
  preferences: {
    depth: 'overview' | 'standard' | 'comprehensive';
    timeAvailable: 'hours' | 'days' | 'weeks';
    priorKnowledge?: string;
  };
}
```

**Response (200 Success)**:
```typescript
{
  data: {
    courseId: string;
    course: CourseJSON;
    estimatedHours: number;
  };
  message: "Course generated successfully";
}
```

**Error Responses**:
- `400 Bad Request`: Invalid content format or preferences
- `401 Unauthorized`: Missing or invalid token
- `413 Payload Too Large`: Content exceeds limits
- `429 Too Many Requests`: Rate limit exceeded
- `500 Internal Server Error`: Generation failure

**Rate Limiting**: 10 course generations per hour

#### Endpoint 2: Get Learning Session
```
POST /api/courses/:courseId/learn
```

**Purpose**: Get AI response for learning interaction

**Request**:
```typescript
{
  userMessage?: string;          // User's question or answer
  action: 'continue' | 'ask' | 'answer' | 'skip';
  context: {
    moduleIndex: number;
    lessonIndex: number;
  };
}
```

**Response**:
```typescript
{
  data: {
    aiResponse: string;          // AI tutor's response
    exercise?: Exercise;         // Next exercise if applicable
    progress: {
      moduleProgress: number;    // Percentage
      overallProgress: number;   // Percentage
    };
  };
}
```

#### Endpoint 3: Save Progress
```
PATCH /api/courses/:courseId/progress
```

**Purpose**: Update course progress

**Request**:
```typescript
{
  currentModule: number;
  currentLesson: number;
  sessionMemory?: any;           // AI conversation state
  performance?: {
    correctAnswers: number;
    totalQuestions: number;
  };
}
```

### Integration Requirements

#### Integration 1: OpenAI via Vercel AI SDK
- **Purpose**: Generate courses and power AI tutoring
- **Direction**: Outbound
- **Authentication**: API key in environment variables
- **Endpoints Used**: generateObject, streamText
- **Data Exchanged**: Course content, user messages, AI responses
- **Frequency**: Real-time during course generation and learning
- **Error Handling**: Retry with exponential backoff, fallback to cached responses
- **Fallback**: Show error message, allow retry, queue for later

#### Integration 2: Supabase
- **Purpose**: Authentication, database, and file storage
- **Direction**: Bidirectional
- **Authentication**: Service key and JWT tokens
- **Endpoints Used**: Auth, Database, Storage
- **Data Exchanged**: User data, courses, progress, uploaded files
- **Frequency**: Real-time
- **Error Handling**: Retry logic, offline queue for non-critical updates
- **Fallback**: Local storage for temporary progress

---

## Technical Requirements

### Architecture

#### System Architecture
```
┌─────────────────────────────────────────────────────────┐
│                    Client Layer                          │
│         Next.js App (React 19 + TypeScript)             │
└────────────┬────────────────────────────────────────────┘
             │ HTTPS
             ▼
┌─────────────────────────────────────────────────────────┐
│                 Next.js API Routes                       │
│    Authentication | Course Gen | Learning | Progress     │
└────────────┬────────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────────┐
│                   Service Layer                          │
│   AI Service (Vercel SDK) | Course Service | Auth       │
└────────────┬────────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────────┐
│                     Data Layer                           │
│     Supabase (PostgreSQL + Auth + Storage + Realtime)   │
└─────────────────────────────────────────────────────────┘
```

#### Technology Stack

**Frontend**:
- **Framework**: Next.js 15.5.4 with App Router - Latest features and performance
- **Language**: TypeScript 5.x - Type safety and developer experience
- **State Management**: React Query + Redux Toolkit - Specified requirement
- **Styling**: Tailwind CSS v4 - Rapid development with utility classes
- **UI Components**: shadcn/ui - High-quality, accessible components
- **Build Tool**: Turbopack - Faster builds than Webpack

**Backend**:
- **Runtime**: Node.js (via Next.js) - Unified JavaScript stack
- **Framework**: Next.js API Routes - Integrated with frontend
- **Language**: TypeScript 5.x - Consistency across stack
- **API Style**: REST - Simple and sufficient for needs
- **Validation**: Zod - TypeScript-first schema validation
- **AI Integration**: Vercel AI SDK - Specified requirement
- **Spaced Repetition**: SM-2 Algorithm - Evidence-based memory optimization

**Database**:
- **Primary Database**: PostgreSQL (via Supabase) - Relational data model fits well
- **ORM/Query Builder**: Supabase client - Integrated solution
- **Migrations**: Supabase migrations - Built-in tooling
- **Caching**: React Query - Client-side caching
- **File Storage**: Supabase Storage - Integrated file handling

**Infrastructure**:
- **Hosting**: Vercel - Optimized for Next.js
- **CDN**: Vercel Edge Network - Automatic optimization
- **Database/Auth**: Supabase Cloud - Managed PostgreSQL + Auth
- **Monitoring**: Vercel Analytics + Sentry - Performance and error tracking

**Authentication**:
- **Provider**: Supabase Auth - Integrated with database
- **Method**: JWT with refresh tokens - Secure and scalable
- **Session Management**: Server-side with middleware refresh
- **MFA**: Optional (future enhancement)

#### Architectural Decisions

**Decision 1: Vercel AI SDK for AI Integration**
- **Context**: Need robust AI integration for course generation and tutoring
- **Options Considered**:
  - **Option A**: Direct OpenAI API - Pros: Full control - Cons: Complex streaming, no helpers
  - **Option B**: LangChain - Pros: Many features - Cons: Overhead, complexity
  - **Option C**: Vercel AI SDK - Pros: Optimized for Next.js, streaming support - Cons: Vendor lock-in
- **Decision**: Vercel AI SDK
- **Rationale**: Best integration with Next.js, built-in streaming, generateObject feature
- **Implications**: Tied to Vercel ecosystem but gain significant developer productivity

**Decision 2: Supabase for Backend Services**
- **Context**: Need auth, database, and storage in integrated solution
- **Options Considered**:
  - **Option A**: Custom backend - Pros: Full control - Cons: Time to build
  - **Option B**: Firebase - Pros: Feature-rich - Cons: NoSQL, vendor lock-in
  - **Option C**: Supabase - Pros: PostgreSQL, open source, integrated - Cons: Fewer features than Firebase
- **Decision**: Supabase
- **Rationale**: PostgreSQL better for relational data, good developer experience, integrated auth
- **Implications**: Single vendor for backend services, some limitations on real-time features

### Code Organization

#### Directory Structure
```
learn-fast/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/            # Auth pages (login, signup)
│   │   ├── (dashboard)/       # Main app pages
│   │   │   ├── courses/       # Course management
│   │   │   ├── learn/         # Learning interface
│   │   │   └── page.tsx       # Dashboard home
│   │   ├── api/               # API routes
│   │   │   ├── courses/       # Course endpoints
│   │   │   └── ai/            # AI interaction endpoints
│   │   └── layout.tsx         # Root layout
│   ├── components/            # React components
│   │   ├── ui/               # shadcn/ui components
│   │   ├── courses/          # Course-specific components
│   │   ├── learning/         # Learning interface components
│   │   └── layouts/          # Layout components
│   ├── lib/                   # Core logic
│   │   ├── ai/               # AI service layer
│   │   ├── courses/          # Course business logic
│   │   ├── supabase/         # Database queries
│   │   └── utils/            # Utility functions
│   ├── hooks/                 # React hooks
│   ├── store/                 # Redux store
│   ├── types/                 # TypeScript types
│   └── ai/                    # AI prompts and config
│       └── prompts/          # Prompt templates
├── public/                    # Static assets
└── .docs/                     # Documentation
```

### Performance Requirements

#### Response Time
- **Page Load**: 95th percentile < 2 seconds
- **API Response**: 95th percentile < 500ms (excluding AI generation)
- **AI Generation**: < 30 seconds for course creation
- **AI Interaction**: < 3 seconds for learning responses

#### Throughput
- **Concurrent Users**: Support 1,000 concurrent users
- **Course Generations**: 100 per minute globally
- **Learning Sessions**: 5,000 concurrent sessions

#### Optimization Strategies
- **Code Splitting**: Route-based automatic splitting via Next.js
- **Lazy Loading**: Components and modules loaded on demand
- **Caching Strategy**: React Query for API responses, browser cache for static assets
- **Database Optimization**: Indexes on frequent queries, connection pooling

### Scalability Requirements

#### Growth Projections
- **Year 1**: 10,000 users, 50,000 courses, 10GB data
- **Year 2**: 100,000 users, 750,000 courses, 150GB data
- **Year 3**: 500,000 users, 5M courses, 1TB data

---

## Appendices

### Appendix A: Glossary
- **Course**: AI-generated concept-based learning path from user content
- **Concept**: Core learning unit with high-level topics, memorization items, and connections
- **Learning Phase**: Stage of learning (initialization, high-level, concept-learning, memorization, drawing-connections)
- **Session Memory**: Preserved AI conversation context for a course
- **Flashcard Item**: Individual piece of knowledge tracked with spaced repetition
- **Ease Factor**: SM-2 algorithm metric (1.3-2.5) indicating item difficulty/mastery
- **Interval**: Number of positions until next review of a flashcard item
- **Comprehension Score**: AI-evaluated understanding score (0-1 scale)
- **Phase Mastery**: Overall mastery level (0-1) for current learning phase
- **Special Question**: Deeper elaboration/connection/application question for enhanced retention
- **SM-2 Algorithm**: Spaced repetition algorithm for optimizing review intervals
- **generateObject**: Vercel AI SDK function for structured JSON generation
- **Course.json**: Structured JSON representation of entire course with concept-based architecture

### Appendix B: References
- Vercel AI SDK Documentation: https://sdk.vercel.ai/docs
- Supabase Documentation: https://supabase.com/docs
- Next.js App Router: https://nextjs.org/docs/app
- shadcn/ui Components: https://ui.shadcn.com
- SM-2 Algorithm: https://super-memory.com/english/ol/sm2.htm (Original SuperMemo algorithm)
- Spaced Repetition Research: https://gwern.net/spaced-repetition

### Appendix C: Technical Specs
- OpenAI API Integration via Vercel AI SDK
- PostgreSQL schema managed by Supabase
- JWT-based authentication with refresh tokens
- Real-time updates via Supabase Realtime
- SM-2 Spaced Repetition Algorithm implementation for flashcard scheduling
- Concept-based course architecture with multi-phase learning

---

## Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-01-09 | Development Team | Initial PRD document |
| 1.1 | 2025-10-09 | Development Team | Updated to reflect concept-based architecture with SM-2 spaced repetition system |

---

## Approval

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Product Owner | TBD | | |
| Engineering Lead | TBD | | |
| Design Lead | TBD | | |
| Executive Sponsor | TBD | | |