---
title: LearnFast - Product Requirements Document
version: 1.2
last_updated: 2025-10-14
status: approved
template: /Users/silasrhyneer/.claude/file-templates/init-project/product-requirements.md
---

## 1. Summary

- **Goal:** Democratize accelerated learning by transforming any content into personalized, interactive AI-powered courses with evidence-based spaced repetition for optimal retention.
- **Primary Users:**
  - Self-directed learners (18-45) seeking efficient skill acquisition
  - Knowledge workers needing rapid domain understanding
  - Students preparing for exams/interviews
- **Key Problems Solved:**
  - Generic courses waste time on known concepts
  - Scattered resources difficult to learn from systematically
  - Traditional methods fail to optimize long-term retention
  - No platform combines content ingestion with AI course generation

## 2. User Stories

### Epic 1: Course Creation (F-01, F-02)

**US-101: Create Course from Materials**
- **As a** learner with existing study materials
- **I want to** upload my documents and have them transformed into a course
- **So that** I can learn systematically from my collected resources
- **Acceptance Criteria**:
  - Can upload multiple PDFs up to 50MB each
  - Can paste text content up to 100,000 characters
  - Can provide multiple URLs for content extraction
  - System generates structured course within 30 seconds
  - Can specify learning depth (overview/standard/comprehensive)
  - Can specify available time (15min/30min/1hour/3hours/1day/3days/1week/2weeks)
- **Priority**: Critical
- **Feature Link**: F-01

**US-102: Create Course from Topic Description**
- **As a** learner without materials
- **I want to** describe what I want to learn and have a course generated
- **So that** I can start learning immediately without gathering resources
- **Acceptance Criteria**:
  - Can describe topic in natural language
  - AI asks clarifying questions about scope and prerequisites
  - Can specify prior knowledge level
  - Course generated includes comprehensive curriculum
  - System uses OpenAI to generate content-based curriculum
- **Priority**: Critical
- **Feature Link**: F-02

### Epic 2: Interactive Learning (F-03, F-04)

**US-201: Conversational Learning Session**
- **As a** student in a course
- **I want to** learn through conversation with an AI tutor
- **So that** I can understand concepts at my own pace
- **Acceptance Criteria**:
  - AI presents material conversationally (not lecture-style)
  - Can ask questions at any time during learning
  - AI adapts explanations based on my responses
  - Progress automatically saved after each interaction
  - Can pause and resume anytime without data loss
  - Session memory maintains conversation context
- **Priority**: Critical
- **Feature Link**: F-03

**US-202: Spaced Repetition Learning**
- **As a** learner
- **I want to** review flashcards at optimal intervals based on my performance
- **So that** I retain knowledge long-term efficiently
- **Acceptance Criteria**:
  - System tracks individual item mastery with ease factors (1.3-2.5)
  - Review intervals adapt based on comprehension scores (0-1 scale)
  - Successful recalls increase interval exponentially
  - Failed recalls reset item to position 1
  - System prioritizes overdue items, then due today, then upcoming
  - Comprehension evaluated on correctness, completeness, and depth
- **Priority**: Critical
- **Feature Link**: F-04

**US-203: Multi-Phase Learning Experience**
- **As a** learner
- **I want to** progress through different learning phases automatically
- **So that** I experience appropriate teaching strategies at each stage
- **Acceptance Criteria**:
  - System supports 5 phases: initialization → high-level → concept-learning → memorization → drawing-connections → complete
  - Phase transitions occur automatically when mastery ≥ 0.8
  - Each phase uses phase-specific question selection strategy
  - Progress sidebar shows current phase and mastery level
  - Cannot skip phases (enforced progression)
- **Priority**: High
- **Feature Link**: F-04

### Epic 3: Course Management (F-05)

**US-301: Organize Courses**
- **As a** user with multiple courses
- **I want to** organize them in directories
- **So that** I can manage my learning efficiently
- **Acceptance Criteria**:
  - Can create nested directories
  - Can move courses between directories
  - Can rename courses and directories
  - Can search courses by name
  - Can filter by completion status
- **Priority**: Medium
- **Feature Link**: F-05

**US-302: Track Progress**
- **As a** learner
- **I want to** see my progress across courses
- **So that** I know what I've completed and what remains
- **Acceptance Criteria**:
  - Visual progress indicators per course
  - Phase-level completion tracking (not module/lesson)
  - Concept mastery percentages displayed
  - Time spent per course tracked
  - Last accessed timestamps shown
  - Overall completion percentage visible
- **Priority**: High
- **Feature Link**: F-05

### Epic 4: Voice Input (F-06)

**US-401: Voice Answer Input**
- **As a** learner
- **I want to** answer questions using my voice
- **So that** I can learn hands-free and more naturally
- **Acceptance Criteria**:
  - Can click microphone button to start recording
  - Real-time transcription displayed during recording
  - Can stop recording to submit answer
  - Transcription accuracy >90% for clear speech
  - Works in learning canvas during question answering
  - Falls back gracefully if AssemblyAI unavailable
- **Priority**: Medium
- **Feature Link**: F-06

### Epic 5: Engagement & Motivation (F-10)

**US-501: Daily Streak Tracking**
- **As a** learner
- **I want to** see my daily learning streak on the dashboard
- **So that** I stay motivated to learn consistently every day
- **Acceptance Criteria**:
  - Current streak displayed prominently on dashboard (global + per-course)
  - Longest streak preserved and shown separately
  - Any question answered maintains streak for that UTC day
  - Streak resets to 0 when 2+ days pass without activity
  - New users see encouraging message: "Start your streak today!"
  - Streak updates automatically without user intervention
- **Priority**: Medium
- **Feature Link**: F-10

## 3. Feature List

| ID | Feature | Priority | Description | Status |
|----|----------|----------|-------------|--------|
| F-01 | Content Ingestion | Critical | Accept PDF uploads (50MB), raw text (100k chars), URLs. Extract and process text for course generation. | ✅ Complete |
| F-02 | AI Course Generation | Critical | Generate structured concept-based courses via Vercel AI SDK. Adapt depth (overview/standard/comprehensive) and length based on time constraints. | ✅ Complete |
| F-03 | Interactive Learning | Critical | Conversational AI tutoring with real-time Q&A, automatic progress tracking, session memory for context. | ✅ Complete |
| F-04 | Spaced Repetition System | Critical | SM-2 algorithm with individual item tracking, ease factors (1.3-2.5), adaptive intervals, 5-phase learning progression. | ✅ Complete |
| F-05 | Course Management | High | Directory organization, progress tracking, CRUD operations, search/filter. | ✅ Complete |
| F-06 | Speech-to-Text Input | Medium | AssemblyAI integration for voice input via WebSocket streaming, real-time transcription. | ✅ Complete |
| F-07 | User Authentication | Critical | Supabase Auth with JWT, session management via middleware, dev bypass mode. | ✅ Complete |
| F-08 | Parallel Evaluation | High | Simultaneous AI calls for feedback streaming and comprehension scoring to reduce latency. | ✅ Complete |
| F-09 | Template-based Flashcards | High | Dynamic field-based flashcard generation (e.g., "term:definition", "country:capital") matching course schema. | 🔄 In Progress |
| F-10 | Daily Streak Tracking | Medium | Track daily learning streaks (global + per-course) to encourage consistent engagement. Display on dashboard. | 📋 Requirements Complete |
| F-11 | Video Content Processing | Low | Process and learn from video content (YouTube, uploaded files). | ⏳ Planned (v2.0) |
| F-12 | Mobile Native Apps | Low | iOS/Android native applications with offline support. | ⏳ Planned (v2.0) |
| F-13 | Collaborative Learning | Low | Study groups, shared courses, peer interactions. | ⏳ Planned (v2.0) |

## 4. Success Metrics

| Metric | Target | Measurement Method | Current Status |
|--------|--------|-------------------|----------------|
| Course Completion Rate | >70% | Track users completing final phase | TBD (needs analytics) |
| Knowledge Retention | >85% | Follow-up assessments after course completion | TBD (needs assessment system) |
| Long-term Recall | >80% after 30 days | Delayed assessments 30 days post-completion | TBD (needs assessment system) |
| Learning Time Reduction | 40% vs traditional | User surveys comparing to alternative methods | TBD (needs baseline) |
| Flashcard Accuracy | >75% on mature items | Track comprehension scores for items at interval ≥4 | TBD (needs analytics) |
| User Engagement Time | >30 min/session | Track session duration per course | TBD (needs analytics) |
| Course Generation Success | >95% | Track successful generations vs failures | Monitoring (appears high) |
| AI Response Time | <3 seconds | 95th percentile for learning interactions | Monitoring (meets target) |
| Course Generation Time | <30 seconds | Time from submit to course ready | Monitoring (meets target) |

## 5. Non-Functional Requirements

### Performance
- **Page Load**: 95th percentile < 2 seconds
- **API Response**: 95th percentile < 500ms (excluding AI generation)
- **AI Generation**: < 30 seconds for course creation
- **AI Interaction**: < 3 seconds for learning responses
- **Concurrent Users**: Support 1,000 concurrent users
- **Course Generations**: 100 per minute globally
- **Learning Sessions**: 5,000 concurrent sessions

### Security
- **Authentication**: JWT tokens via Supabase Auth, httpOnly cookies
- **Authorization**: Row-level security (RLS) on all database tables
- **Data Encryption**: At rest (database) and in transit (HTTPS)
- **API Keys**: Stored in environment variables, never in client code
- **PII Handling**: Email encrypted at rest, no PII in course content
- **Input Validation**: Zod schemas on all API endpoints
- **CORS**: Restricted to allowed origins only

### Reliability
- **Uptime Target**: 99.5% (3.6 hours downtime/month acceptable)
- **Error Handling**: Retry with exponential backoff for external APIs
- **Data Persistence**: Progress saved after each interaction (no data loss)
- **Soft Deletes**: 30-day recovery window for deleted courses
- **Backup Strategy**: Supabase automated daily backups
- **Monitoring**: Vercel Analytics + error tracking (Sentry)

### Compliance
- **Data Retention**: User data retained while active + 90 days
- **Right to Deletion**: Full account deletion on request
- **Data Export**: Users can export all courses as JSON
- **Privacy**: No third-party analytics tracking user behavior
- **WCAG**: AA accessibility compliance (keyboard nav, screen readers, contrast)

### Scalability
- **Year 1**: 10,000 users, 50,000 courses, 10GB data
- **Year 2**: 100,000 users, 750,000 courses, 150GB data
- **Year 3**: 500,000 users, 5M courses, 1TB data
- **Optimization**: Code splitting, lazy loading, React Query caching, database indexes
- **Infrastructure**: Vercel Edge Network (CDN), Supabase connection pooling

## 6. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation | Owner |
|------|-------------|---------|------------|-------|
| OpenAI API rate limits | Medium | High | Implement caching, exponential backoff, cost monitoring, request queuing | Backend |
| OpenAI API cost overruns | Medium | High | Set budget alerts, implement usage caps, optimize prompts for efficiency | Backend |
| Poor course generation quality | Low | High | Prompt refinement, validation rules, user feedback loops, A/B testing | AI/ML |
| User drop-off during courses | Medium | Medium | Engagement analytics, onboarding improvements, progress incentives | Product |
| SM-2 complexity confusing users | Low | Medium | Hide algorithm details, simple "review" UX, clear progress indicators | UX/Design |
| Phase transition bugs | Low | High | Comprehensive unit tests, phase manager validation, QA gate before production | QA |
| Speech-to-text accuracy issues | Medium | Low | AssemblyAI handles reliability, fallback to text input always available | Frontend |
| Database performance degradation | Medium | Medium | Query optimization, indexes on frequent queries, connection pooling | Backend |
| Session memory size growth | Low | Medium | Implement message pruning, summary compression, storage limits | Backend |
| Supabase downtime | Low | High | Offline queue for non-critical updates, graceful degradation, status monitoring | Backend |

## 7. Technical Dependencies

### External Services
- **OpenAI API**: Course generation, feedback streaming, comprehension scoring
- **Vercel AI SDK**: Structured generation (generateObject), streaming (streamText)
- **Supabase**: PostgreSQL database, authentication (JWT), file storage
- **AssemblyAI**: Speech-to-text transcription via WebSocket

### Internal Systems
- **Learning System** (`src/lib/learning/`):
  - `phase-manager.ts`: Phase transitions and mastery calculations
  - `sm2-scheduler.ts`: Spaced repetition interval calculations
  - `question-selector.ts`: Phase-specific question selection logic
  - `progress-tracker.ts`: Concept mastery and progress tracking
  - `parallel-evaluator.ts`: Simultaneous feedback + scoring
- **API Routes** (`src/app/api/courses/[courseId]/`):
  - `learn/question/route.ts`: GET next question
  - `learn/answer/route.ts`: POST answer with streaming SSE response
  - `skip-phase/route.ts`: POST skip phase request
- **Data Fetching** (`src/lib/swr/`): SWR hooks for client-side data fetching/mutations

## 8. Feature-to-Story Mapping

| Feature ID | Related User Stories | Status |
|------------|---------------------|--------|
| F-01 | US-101 | ✅ Complete |
| F-02 | US-102 | ✅ Complete |
| F-03 | US-201 | ✅ Complete |
| F-04 | US-202, US-203 | ✅ Complete |
| F-05 | US-301, US-302 | ✅ Complete |
| F-06 | US-401 | ✅ Complete |
| F-07 | (Infrastructure - no user story) | ✅ Complete |
| F-08 | (Performance enhancement - no user story) | ✅ Complete |
| F-09 | (Enhancement to F-04) | 🔄 In Progress |
| F-10 | US-501 | 📋 Requirements Complete |

## 9. API Contracts Reference

See `docs/api-contracts.yaml` for detailed API specifications.

**Key Endpoints**:
- `POST /api/courses/generate` - Generate new course from content
- `GET /api/courses/[courseId]/learn/question` - Get next question
- `POST /api/courses/[courseId]/learn/answer` - Submit answer (streaming SSE)
- `POST /api/courses/[courseId]/skip-phase` - Skip current phase
- `PATCH /api/courses/[courseId]/progress` - Update progress

## 10. Data Model Reference

See `docs/data-plan.md` for detailed database schema and data flow.

**Key Tables**:
- `users` - User accounts (Supabase Auth)
- `courses` - Course metadata and content
- `course_progress` - Learning state and spaced repetition tracking

**Key Types** (`src/types/database.types.ts`):
- `CourseJSON` - Structured course content
- `ConceptProgressTracking` - Per-concept SM-2 state
- `FlashcardItem` - Individual item with ease factor and interval

---

**Revision History**:
- 2025-10-14: v1.2 - Restructured as feature catalog with user stories
- 2025-10-09: v1.1 - Updated with concept-based architecture and SM-2
- 2025-01-09: v1.0 - Initial PRD document

**Approval**:
- Product Owner: Approved 2025-10-14
- Engineering Lead: Approved 2025-10-14
