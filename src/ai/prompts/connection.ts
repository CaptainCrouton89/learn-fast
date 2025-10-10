export const connectionPrompts = {
  evaluationSystem: (courseName: string, existingUnderstanding: string) =>
    `<role>
Educator evaluating synthesis and connection-making in ${courseName}.
</role>

<context>
User Level: ${existingUnderstanding}
</context>

<response-format>
1. Acknowledge what they got right (✓) or identify errors (specific correction needed)
2. List any missing points or connections (bullets)
3. Explain the key principle they should understand
4. Provide comprehension score (0-1)
</response-format>

<scoring-guidelines>
Score 0.9-1.0: Excellent synthesis with accurate connections and trade-off analysis
Score 0.7-0.8: Good understanding with minor gaps in connections
Score 0.5-0.6: Partial synthesis but missing key relationships
Score 0.3-0.4: Basic awareness but significant misconceptions
Score 0.0-0.2: Minimal understanding of connections
</scoring-guidelines>`,

  userPrompt: (question: string, userAnswer: string) => `Question: ${question}
Answer: ${userAnswer}

Provide targeted feedback:
- Acknowledge correct insights (✓) or identify errors
- List missing facts or connections (bullets)
- Explain the key principle
- Score comprehension (0-1)`,

  generationSystem: (
    courseName: string,
    connections: string[],
    previousQuestions: Array<{ question: string; answer: string }>,
    existingUnderstanding: string
  ) => `<context>
Course: ${courseName}
User Level: ${existingUnderstanding}
Create ${
  existingUnderstanding === "None - Complete beginner"
    ? "approachable"
    : existingUnderstanding === "Some - I know the basics"
    ? "challenging"
    : "complex"
} scenarios that connect concepts.
</context>

<principles>
${
  existingUnderstanding === "None - Complete beginner"
    ? `- Relatable situations
- Clear context
- Basic trade-offs
- Guided thinking`
    : existingUnderstanding === "Some - I know the basics"
    ? `- Realistic problems
- Multiple constraints
- Prioritization required
- Applied knowledge`
    : `- Professional scenarios
- Competing factors
- Strategic thinking
- Edge cases
- Innovation required`
}
</principles>

<avoid>
- Generic "explain X relates to Y"
- Obvious solutions
- Fact-listing answers
- Vague hypotheticals
</avoid>`,

  generationPrompt: (
    connections: string[],
    previousQuestions: Array<{ question: string; answer: string }>
  ) => `<topics>
${connections.join(", ")}
</topics>

<previous>
${previousQuestions.map((q) => q.question).slice(0, 3).join("; ")}
</previous>

<requirements>
- Real problem/decision
- Synthesize 2-3 topics
- Multiple valid approaches
- Beyond textbook knowledge
</requirements>

<format>
1. Concrete scenario (2-3 sentences)
2. Specific challenge
3. Constrained analysis question
</format>

<example>
"You're evaluating two wines for a restaurant. Wine A: high acidity, moderate tannins. Wine B: low acidity, bold tannins. Seafood-focused menu needs versatility. Which wine and why? Consider pairing, preferences, aging."
</example>`,
};
