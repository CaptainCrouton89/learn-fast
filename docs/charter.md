---
title: LearnFast Project Charter
owner: Development Team
last_updated: 2025-10-14
status: approved
template: /Users/silasrhyneer/.claude/file-templates/init-project/charter.md
---

## 1. Overview

- **Project Name:** LearnFast
- **Summary:** AI-powered adaptive learning platform that transforms any content (PDFs, text, URLs) into personalized, interactive courses with sophisticated spaced repetition using SM-2 algorithm for optimal long-term retention.
- **Problem Statement:** Traditional learning methods waste time with one-size-fits-all approaches that don't adapt to existing knowledge, available time, or individual memory patterns. Students struggle with generic courses, scattered resources, and rapid knowledge decay due to lack of evidence-based retention strategies.
- **Goals & Objectives:**
  - **O1**: Reduce learning time by 40% compared to traditional methods through AI personalization
  - **O2**: Achieve >85% knowledge retention rates through adaptive content delivery
  - **O3**: Maintain >80% recall after 30 days via SM-2 spaced repetition
  - **O4**: Reach >70% course completion rate through engagement optimization
  - **O5**: Generate personalized courses from any content in <30 seconds

## 2. Scope

### In Scope (v1.0)
1. **Content Ingestion**: PDF upload (50MB), raw text (100k chars), URL extraction, topic descriptions
2. **AI Course Generation**: Structured concept-based courses via Vercel AI SDK with adaptive depth (overview/standard/comprehensive) and time-aware planning
3. **5-Phase Learning System**:
   - Initialization → High-level → Concept-learning → Memorization → Drawing-connections → Complete
   - Phase-specific question strategies
   - Automated phase transitions based on mastery thresholds
4. **SM-2 Spaced Repetition**:
   - Individual item tracking with ease factors (1.3-2.5)
   - Adaptive review intervals based on comprehension scores (0-1 scale)
   - Parallel evaluation for efficient feedback
5. **Interactive Learning**: Conversational AI teaching, real-time Q&A, automatic progress tracking, session memory
6. **Course Management**: Directory organization, progress tracking, course CRUD operations
7. **Speech-to-Text**: AssemblyAI integration for voice input via WebSocket streaming

### Out of Scope (v1.0)
- Video content processing (defer to v2 - complexity)
- Mobile native apps (web-first approach)
- Social/collaborative features (focus on individual learning)
- Multi-language support (English-only for quality control)
- Offline mode (architecture complexity)
- Content marketplace (potential future feature)

## 3. Success Metrics

### Primary KPIs
- **Course Completion Rate**: >70% (indicates effective engagement)
- **Knowledge Retention**: >85% on follow-up assessments (validates learning)
- **Long-term Recall**: >80% after 30 days (validates spaced repetition)

### Secondary KPIs
- Average Learning Time Reduction: 40% vs traditional methods
- Average Flashcard Accuracy: >75% on mature items
- User Engagement Time: >30 minutes per session
- Course Generation Success Rate: >95%
- AI Response Time: <3 seconds for learning interactions
- Course Generation Time: <30 seconds

### Target Outcomes
- Users master new topics 40% faster while maintaining superior retention through optimized spaced repetition
- Platform demonstrates measurable improvement over traditional learning methods
- Scalable personalized learning accessible to anyone with study materials

## 4. Constraints & Assumptions

### Time Constraints
- **Phase**: Active v1.0 development
- **Iteration Cycle**: Continuous deployment with feature flags
- **MVP Timeline**: Core learning system complete, focusing on UI/UX refinements

### Budget / Resources
- **Tech Stack**: Next.js 15.5.4, React 19, TypeScript, Tailwind v4
- **External Services**:
  - OpenAI API via Vercel AI SDK (consumption-based)
  - Supabase (PostgreSQL + Auth + Storage)
  - AssemblyAI (speech-to-text)
- **Infrastructure**: Vercel hosting (optimized for Next.js)

### Technical Constraints
- Supabase remote instance ONLY (never local)
- Three distinct client patterns (server/client/middleware)
- SM-2 algorithm constants fixed (changes require requirements update)
- Server-side conversation history as source of truth

### Dependencies
- **External APIs**: OpenAI availability, AssemblyAI uptime, Supabase reliability
- **Technical**: Vercel AI SDK for streaming/structured generation, SWR for data fetching
- **Core Systems**: Learning phase manager, SM-2 scheduler, question selector, parallel evaluator

### Assumptions
- Users have reliable internet connection
- Content primarily text-based and English language
- PDF text extraction sufficient (images ignored in v1)
- OpenAI models maintain quality and availability
- Users understand basic learning concepts (no pedagogical training needed)
- Spaced repetition provides measurable retention benefits

## 5. Stakeholders

| Role | Name | Responsibility |
|------|------|----------------|
| Product Owner | Development Team | Feature prioritization, requirements, roadmap |
| Engineering Lead | Development Team | Architecture, implementation, code quality |
| AI/ML Lead | Development Team | Prompt engineering, evaluation algorithms, SM-2 implementation |
| QA Lead | Development Team | Testing, validation, bug tracking |
| End Users | Self-directed learners, knowledge workers | Feedback, usage patterns, feature requests |

## 6. Strategic Context

### Business Goal
Democratize accelerated learning through AI personalization, making private tutor-quality education accessible at web app scale.

### User Value
- Save time through adaptive content delivery
- Learn efficiently with AI-powered tutoring
- Retain knowledge better through evidence-based spaced repetition
- Transform scattered resources into structured learning paths

### Market Position
Positioned between generic MOOCs (Coursera, Udemy) and expensive personal tutoring:
- **vs MOOCs**: Dynamic generation from user content vs fixed courses
- **vs ChatGPT**: Structured curriculum with progress tracking vs free-form Q&A
- **vs Anki**: Combines conceptual understanding with memorization
- **vs Khan Academy**: Adapts to user's time and depth preferences

### Competitive Advantages
1. Content ingestion + AI course generation (no existing platform combines both)
2. 5-phase learning system with phase-specific strategies
3. SM-2 spaced repetition integrated into learning flow
4. Parallel evaluation for instant feedback
5. Concept-based architecture (not module/lesson hierarchy)

## 7. Risks & Mitigations

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| OpenAI API rate limits/costs | High | Medium | Implement caching, exponential backoff, cost monitoring |
| Poor course generation quality | High | Low | Prompt refinement, validation, user feedback loops |
| User drop-off during courses | Medium | Medium | Engagement analytics, A/B testing, tutorial improvements |
| SM-2 complexity confusing users | Medium | Low | Hide algorithm details, focus on simple "review" UX |
| Phase transition bugs | High | Low | Comprehensive testing, phase manager unit tests |
| Speech-to-text accuracy issues | Low | Medium | AssemblyAI handles reliability, fallback to text input |

## 8. Approval & Sign-off

**Document Status**: Approved for active development

**Key Decisions Ratified**:
- ✅ Vercel AI SDK for AI integration (2025-01-09)
- ✅ Supabase for backend services (2025-01-09)
- ✅ SM-2 algorithm for spaced repetition (2025-10-09)
- ✅ 5-phase learning system architecture (2025-10-09)
- ✅ AssemblyAI for speech-to-text (recent)
- ✅ Split API architecture (question/answer endpoints) (2025-10-09)

**Next Review**: After v1.0 feature complete, before v2.0 planning

---

**Revision History**:
- 2025-10-14: Initial charter created from existing PRD
- 2025-10-09: PRD v1.1 updated with concept-based architecture
- 2025-01-09: PRD v1.0 initial document
