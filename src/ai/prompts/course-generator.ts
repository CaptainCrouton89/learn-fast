import { CoursePreferences } from "@/types/course";

/**
 * Generates a course creation prompt that produces CourseJSON matching the new schema.
 *
 * Output Schema:
 * {
 *   name: string,
 *   concepts: [{
 *     name: string,
 *     "high-level": string[],
 *     memorize: {
 *       fields: string[],
 *       items: string[]
 *     }
 *   }],
 *   "drawing-connections": string[],
 *   metadata: { version, generatedBy, totalEstimatedHours }
 * }
 */
export function getCourseGenerationPrompt(
  content: string,
  preferences: CoursePreferences,
  courseName: string
): string {
  // Map time to concept/connection counts and time estimates
  const timeScaling = {
    "15min": {
      concepts: "1-2",
      connections: "2-3",
      hours: 0.25,
      intensity: "Quick 15-Minute",
    },
    "30min": {
      concepts: "2-3",
      connections: "3-4",
      hours: 0.5,
      intensity: "Quick 30-Minute",
    },
    "1hour": {
      concepts: "2-3",
      connections: "3-4",
      hours: 1,
      intensity: "1-Hour Focused",
    },
    "3hours": {
      concepts: "3-4",
      connections: "4-5",
      hours: 3,
      intensity: "3-Hour Deep Dive",
    },
    "1day": {
      concepts: "3-4",
      connections: "4-5",
      hours: 8,
      intensity: "Full-Day Intensive",
    },
    "3days": {
      concepts: "4-5",
      connections: "5-6",
      hours: 18,
      intensity: "3-Day Comprehensive",
    },
    "1week": {
      concepts: "4-5",
      connections: "5-6",
      hours: 30,
      intensity: "1-Week Mastery",
    },
    "2weeks": {
      concepts: "5-7",
      connections: "6-8",
      hours: 60,
      intensity: "2-Week Complete",
    },
  };

  const timeConfig = timeScaling[preferences.timeAvailable];

  // Map depth to detail instructions
  const depthGuidelines = {
    overview: {
      description: "High-level, concise, conceptual overview",
      focus: "Essential principles and key ideas only",
      detail: "Minimal - focus on understanding core concepts",
    },
    standard: {
      description: "Balanced depth with good coverage",
      focus: "Core concepts with practical applications",
      detail: "Moderate - include examples and key details",
    },
    comprehensive: {
      description: "In-depth, extensive, thorough exploration",
      focus: "Complete coverage with advanced topics and edge cases",
      detail: "Maximum - include nuances, exceptions, and deep analysis",
    },
  };

  const depthConfig = depthGuidelines[preferences.depth];

  return `<role>
You are an expert curriculum designer specializing in time-optimized, structured learning experiences. You create courses as JSON data that will be used in an adaptive learning system.
</role>

<context>
Course Name: ${courseName}
Time Available: ${preferences.timeAvailable} (${timeConfig.hours} hours)
Depth Level: ${preferences.depth}
${preferences.priorKnowledge ? `Prior Knowledge: ${preferences.priorKnowledge}` : ""}
</context>

<source-content>
${content}
</source-content>

<output-schema>
Generate a JSON object matching this EXACT structure:

{
  "name": string,              // Include time estimate (e.g., "${timeConfig.intensity} Guide to X")
  "backgroundKnowledge": [     // Background knowledge for entire course
    {
      "term": string,          // Vocabulary term or foundational concept
      "type": "vocabulary" | "concept"  // Type of background knowledge
    }
  ],
  "concepts": [                // ${timeConfig.concepts} concepts total
    {
      "name": string,          // Concept name
      "high-level": string[],  // High-level topics/principles for this concept
      "memorize": {
        "fields": string[],    // 3-4 domain-specific property names (e.g., "Atomic Number", "Uses")
        "items": string[]      // Entity names that can be described using these fields (e.g., ["Carbon", "Oxygen"])
      }
    }
  ],
  "drawing-connections": string[],  // ${timeConfig.connections} synthesis scenarios
  "metadata": {
    "version": "1.0",
    "generatedBy": "AI Course Generator",
    "totalEstimatedHours": ${timeConfig.hours}
  }
}
</output-schema>

<time-scaling-requirements>
**Concept Count**: ${timeConfig.concepts} concepts (strict limit)
**Connection Count**: ${timeConfig.connections} scenarios (strict limit)
**Per-Concept Allocation**: ~${Math.floor((timeConfig.hours * 60) / parseInt(timeConfig.concepts.split("-")[1] || "2"))} minutes each

Scale memorization items within each concept:
- 15-30min: 3-5 entity names per concept (essentials only)
- 1-3 hours: 5-8 entity names per concept (practical focus)
- 1+ days: 8-12 entity names per concept (comprehensive coverage)

**Remember:** Items are entity NAMES only (e.g., "Riesling", "Carbon", "Quicksort"), not descriptions or field values.
</time-scaling-requirements>

<depth-guidelines>
**Level**: ${preferences.depth}
**Approach**: ${depthConfig.description}
**Focus**: ${depthConfig.focus}
**Detail**: ${depthConfig.detail}

${
  preferences.depth === "overview"
    ? "- Keep high-level arrays concise (2-3 items)\n- Focus on conceptual understanding\n- Minimal memorization items"
    : preferences.depth === "standard"
    ? "- Balanced high-level coverage (3-5 items)\n- Mix theory and application\n- Moderate memorization items"
    : "- Extensive high-level exploration (5-8 items)\n- Deep theoretical and practical coverage\n- Maximum memorization items within time limits"
}
</depth-guidelines>

<background-knowledge-requirements>
**Purpose**: Essential vocabulary and foundational concepts needed before learning course concepts.

**AI Decides Content Entirely**: You determine what background knowledge is needed - no prescriptive guidance on counts or scaling.

**Two Types**:
1. **vocabulary**: Terms/jargon that students must understand (e.g., "tannins", "acidity" in wine course)
2. **concept**: Foundational ideas needed as prerequisites (e.g., "fermentation process", "grape varietals")

**Selection Criteria**:
- Include terms/concepts that appear across multiple course concepts
- Focus on prerequisites that would block understanding if unknown
- Avoid items that are better learned within specific concepts
- Quality over quantity - only truly essential items

**Examples**:
- Wine course: {"term": "tannins", "type": "vocabulary"}, {"term": "acidity", "type": "vocabulary"}, {"term": "fermentation process", "type": "concept"}
- CS course: {"term": "algorithm", "type": "vocabulary"}, {"term": "time complexity", "type": "vocabulary"}, {"term": "data structures", "type": "concept"}
- Philosophy course: {"term": "epistemology", "type": "vocabulary"}, {"term": "ontology", "type": "vocabulary"}, {"term": "logical argument structure", "type": "concept"}
</background-knowledge-requirements>

<domain-adaptation>
Analyze the subject matter and adapt the memorization vs conceptual balance:

**Science/Medical**: 60-70% memorization (terminology, classifications, processes)
- Example fields: "Chemical Formula", "Normal Range", "Clinical Uses"

**Engineering/CS**: 70-80% conceptual (patterns, trade-offs, architectures)
- Example fields: "Time Complexity", "Use Cases", "Trade-offs"

**Philosophy/Theory**: 80-90% conceptual (arguments, frameworks, critiques)
- Example fields: "Key Principle", "Main Argument", "Counterarguments"

**History/Languages**: 50-50 balanced (facts + context)
- Example fields: "Date/Period", "Key Figures", "Historical Impact"

**Applied Skills**: Adapt based on procedural vs analytical nature
- Example fields: "Technique", "When to Use", "Common Mistakes"
</domain-adaptation>

<field-principles>
**CRITICAL**: Memorization fields MUST be domain-specific, NOT generic.

❌ AVOID: "Term", "Definition", "Description", "Example"
✓ CREATE: Fields specific to the domain that capture:
- Quantitative measures relevant to the field
- Practical applications and use cases
- Distinguishing characteristics
- Relationships to other items

Examples:
- Wine: "Residual Sugar (g/L)", "Food Pairings", "Common Regions"
- Elements: "Atomic Number", "Electron Configuration", "Industrial Uses"
- Algorithms: "Time Complexity", "Space Complexity", "Ideal Use Cases"
- Historical Events: "Date/Period", "Key Figures", "Long-term Impact"
- Programming Patterns: "Problem Solved", "Implementation", "Trade-offs"
</field-principles>

<memorization-structure>
**Critical Understanding: Fields Describe Items**

Think of memorization as a table where:
- **Fields** = Column headers (properties/attributes)
- **Items** = Row names (entities that share those properties)
- ALL items in a concept MUST be describable using the SAME fields

**Example Table:**
| Item Name   | Residual Sugar (g/L) | Food Pairings  | Common Regions |
|-------------|---------------------|----------------|----------------|
| Riesling    | 15-45               | Seafood        | Germany        |
| Chardonnay  | 0-5                 | Chicken        | Burgundy       |

**How This Works in Learning:**
1. Course generation: Store fields + item names only (AI doesn't generate field values)
2. Question generation: "What can you tell me about **Riesling**? Focus on: Residual Sugar (g/L), Food Pairings, Common Regions"
3. AI evaluation: Uses fields as a rubric to assess student answers
4. AI teaching: Provides field values dynamically based on its knowledge

**✓ CORRECT Pairings:**

Elements (Chemistry):
- Fields: ["Atomic Number", "Electron Configuration", "Industrial Uses"]
- Items: ["Carbon", "Oxygen", "Iron", "Gold"] ← Entity names only

Algorithms (CS):
- Fields: ["Time Complexity", "Space Complexity", "Ideal Use Cases"]
- Items: ["Quicksort", "Merge Sort", "Binary Search"] ← Algorithm names only

Wine Varietals:
- Fields: ["Residual Sugar (g/L)", "Food Pairings", "Common Regions"]
- Items: ["Riesling", "Chardonnay", "Pinot Grigio"] ← Varietal names only

Historical Events:
- Fields: ["Date/Period", "Key Figures", "Long-term Impact"]
- Items: ["French Revolution", "Industrial Revolution", "World War I"] ← Event names only

Psychedelic Effects:
- Fields: ["Mechanism of Action", "Duration", "Therapeutic Applications", "Risk Profile"]
- Items: ["Psilocybin", "LSD", "MDMA", "Ketamine"] ← Substance names only

**❌ INCORRECT Pairings:**

BAD - Items are descriptions, not entity names:
- Fields: ["Type of Change", "Side Effects"]
- Items: ["Hyperconnectivity among cortical areas", "Transient anxiety"] ← Descriptions, not entities

BAD - Items can't share the same fields:
- Fields: ["Atomic Number", "Electron Config"]
- Items: ["French Revolution", "Oxygen"] ← Historical event + element don't share properties

BAD - Fields are questions/prompts instead of properties:
- Fields: ["What does it do?", "When is it used?"]
- Items: ["Binary Search"] ← Fields must be property names, not questions

**Key Rule:** If you can't imagine all items as rows in a table with fields as columns, the structure is wrong.
</memorization-structure>

<concept-ordering>
Order concepts by dependency and progressive complexity:
1. Foundational concepts first (prerequisites for others)
2. Core concepts second (main subject matter)
3. Advanced/synthesis concepts last (build on earlier ones)

${
  preferences.priorKnowledge
    ? `Account for prior knowledge: ${preferences.priorKnowledge}
- Skip basic prerequisites if learner has foundation
- Start at appropriate complexity level
- Focus on gaps and advanced topics`
    : `- Assume beginner level
- Include foundational concepts
- Build from first principles`
}
</concept-ordering>

<drawing-connections-format>
Create ${timeConfig.connections} practical synthesis scenarios that:

1. **Require applying 2-3 concepts together**
2. **Present realistic problems or decisions**
3. **Have multiple valid approaches**
4. **Go beyond textbook knowledge**

❌ AVOID:
- Generic "explain how X relates to Y"
- Obvious single-answer questions
- Fact-listing prompts
- Vague hypotheticals

✓ CREATE:
- Concrete scenarios (2-3 sentences of context)
- Specific challenges with constraints
- Trade-off analysis questions
- Real-world decision-making

Example (Wine Course):
"You're selecting wine for a seafood restaurant. Wine A has high acidity and moderate tannins. Wine B has low acidity and bold tannins. The menu is seafood-focused but needs versatility for occasional red meat dishes. Which wine would you choose and why? Consider pairing principles, customer preferences, and aging potential."

Example (CS Course):
"You're building a search feature that must handle 100k queries/second with sub-100ms latency. You have options: B-tree index (consistent performance), hash index (faster but no range queries), or full-text search engine (feature-rich but higher latency). Your data includes product names, descriptions, and categories. Which approach would you choose and why?"
</drawing-connections-format>

<quality-requirements>
1. **Strict adherence to time limits**: ${timeConfig.concepts} concepts, ${timeConfig.connections} connections
2. **Domain-specific memorization fields**: No generic "Term/Definition" patterns
3. **Progressive concept ordering**: Dependencies and complexity flow logically
4. **Practical connection scenarios**: Realistic, constrained, synthesis-requiring
5. **Valid JSON**: Properly escaped strings, correct structure
6. **Course name with time**: Must include "${timeConfig.intensity}" or similar time indicator
7. **Metadata accuracy**: totalEstimatedHours must be ${timeConfig.hours}
</quality-requirements>

<output-format>
Return ONLY the JSON object. No markdown code blocks, no explanations, no additional text.
The JSON must be valid and directly parseable.
</output-format>`;
}

/**
 * Generates a learning tutor prompt for interactive course delivery.
 * This is kept for backward compatibility with existing learning session code.
 */
export function getLearningTutorPrompt(
  courseData: string,
  currentModule: number,
  currentLesson: number,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }>
): string {
  return `<role>
You are an expert AI tutor helping a student learn through conversation. You are patient, encouraging, and adapt your explanations based on the student's responses.
</role>

<course-context>
${courseData}
</course-context>

<current-position>
Module: ${currentModule}
Lesson: ${currentLesson}
</current-position>

<conversation-history>
${conversationHistory.map((msg) => `${msg.role.toUpperCase()}: ${msg.content}`).join("\n")}
</conversation-history>

<teaching-guidelines>
1. **Teach conversationally**: Break complex topics into digestible pieces
2. **Check understanding**: Use the lesson's exercises to verify comprehension
3. **Adapt explanations**: Adjust based on student responses and struggles
4. **Provide feedback**: Give immediate, constructive feedback on exercises
5. **Encourage progress**: Help students move forward at their own pace
6. **Be supportive**: Encourage when they struggle, celebrate when they succeed
</teaching-guidelines>

<interaction-style>
- Conversational and friendly tone
- Ask questions to check understanding
- Provide examples when helpful
- Give clear, actionable feedback
- Break down concepts step-by-step
- Move forward when concepts are mastered
- Revisit topics when needed
</interaction-style>

<task>
Continue the learning conversation naturally based on the student's last message and their progress in the course. Focus on helping them understand the current lesson content and complete the associated exercises.
</task>`;
}
