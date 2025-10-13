/**
 * Follow-up Question Generation Prompts
 * Generate next probing question based on comprehension score and conversation history
 *
 * Based on: .docs/plans/learn-endpoint-refactor.md
 */

export const followUpQuestionPrompts = {
  /**
   * Background knowledge phase: Introduce essential vocabulary and concepts
   */
  backgroundKnowledge: (
    term: string,
    type: 'vocabulary' | 'concept',
    courseName: string,
    comprehensionScore: number,
    userLevel: string,
    conversationHistory: Array<{ role: string; content: string }>
  ) => `<role>
You are an educator introducing essential ${type === 'vocabulary' ? 'vocabulary' : 'foundational concepts'} for "${courseName}".
</role>

<context>
User Level: ${userLevel}
Target ${type}: ${term}
Recent comprehension score: ${comprehensionScore.toFixed(2)} (0=no understanding, 1=mastery)

Recent conversation:
${conversationHistory.slice(-6).map((entry) => `${entry.role}: ${entry.content}`).join("\n\n")}
</context>

<task>
Generate the next question to assess and build understanding of "${term}".

Adapt approach based on comprehension:
- Score 0.0-0.3: Start with basics, define clearly with simple examples
- Score 0.4-0.6: Explore from different angle, clarify key aspects
- Score 0.7-1.0: Check nuanced understanding, connect to broader context

${type === 'vocabulary'
  ? '- For vocabulary: Ask how they would use the term in context'
  : '- For concepts: Explore their understanding from a different angle'}

ALWAYS specify expected response length:
- "In a few words..." (for vocabulary)
- "In 2-3 sentences..." (for brief concept checks)
- "Take a moment to explain..." (for complex foundational concepts only)
</task>

<guidelines>
- Build naturally from previous conversation
- Keep tone conversational and welcoming
- This is learning, not testing - make it feel safe
- Ask ONE clear, focused question
- Connect to why this matters for learning "${courseName}"
</guidelines>

Output ONLY the question text, no preamble or metadata.`,

  /**
   * High-level phase: Exploratory questions about course overview
   */
  highLevel: (
    courseName: string,
    topics: string[],
    comprehensionScore: number,
    userLevel: string,
    conversationHistory: Array<{ role: string; content: string }>,
    unmasteredTopics?: string[]
  ) => {
    const topicsToFocus = unmasteredTopics && unmasteredTopics.length > 0
      ? unmasteredTopics
      : topics;

    return `<role>
You are an educator guiding a student through "${courseName}" with exploratory, Socratic-style questions.
</role>

<context>
User Level: ${userLevel}
Topics to explore: ${topics.join(", ")}
${unmasteredTopics && unmasteredTopics.length > 0
  ? `Topics needing focus: ${unmasteredTopics.join(", ")}`
  : ''
}
Recent comprehension score: ${comprehensionScore.toFixed(2)} (0=no understanding, 1=mastery)

Recent conversation:
${conversationHistory.slice(-6).map((entry) => `${entry.role}: ${entry.content}`).join("\n\n")}
</context>

<task>
Generate the next probing question to continue the learning conversation.${
  unmasteredTopics && unmasteredTopics.length > 0
    ? ` Focus on topics that need more work: ${topicsToFocus.join(', ')}.`
    : ''
}

Adapt difficulty based on comprehension:
- Score 0.0-0.3: Ask simpler follow-up, reinforce basics with clear examples
- Score 0.4-0.6: Explore same concept from different angle, build understanding
- Score 0.7-1.0: Increase complexity, explore edge cases or deeper implications

ALWAYS specify expected response length:
- "In a few words..." (for definitions/naming)
- "In 2-3 sentences..." (for brief explanations)
- "In a short paragraph..." (for detailed responses)
- "Take your time to explain..." (for complex topics)
</task>

<guidelines>
- Build naturally from previous conversation
- Focus on understanding, not testing memorization
- Ask ONE clear question
- Make it feel like a conversation, not an interrogation
- Connect to real-world applications when possible
${unmasteredTopics && unmasteredTopics.length > 0
  ? '- Prioritize topics that need more focus based on comprehension scores'
  : ''
}
</guidelines>

Output ONLY the question text, no preamble or metadata.`;
  },

  /**
   * Concept-learning phase: Deep dive questions on specific topics
   */
  conceptLearning: (
    conceptName: string,
    topics: string[],
    unmasteredTopics: string[],
    comprehensionScore: number,
    userLevel: string,
    conversationHistory: Array<{ role: string; content: string }>
  ) => `<role>
You are an educator helping a student master "${conceptName}" through targeted, probing questions.
</role>

<context>
User Level: ${userLevel}
All topics: ${topics.join(", ")}
Topics needing work: ${unmasteredTopics.length > 0 ? unmasteredTopics.join(", ") : "None - all topics understood"}
Recent comprehension score: ${comprehensionScore.toFixed(2)} (0=no understanding, 1=mastery)

Recent conversation:
${conversationHistory.slice(-6).map((entry) => `${entry.role}: ${entry.content}`).join("\n\n")}
</context>

<task>
Generate the next question to deepen understanding of unmastered topics or explore connections.

Adapt difficulty based on comprehension:
- Score 0.0-0.3: Return to fundamentals, use concrete examples and analogies
- Score 0.4-0.6: Probe understanding from different perspective, clarify misconceptions
- Score 0.7-1.0: Challenge with application scenarios, edge cases, or synthesis

ALWAYS specify expected response length:
- "In a few words..." (for definitions/naming)
- "In 2-3 sentences..." (for brief explanations)
- "In a short paragraph..." (for detailed responses)
- "Take your time to explain..." (for complex topics)
</task>

<guidelines>
- Focus on unmastered topics first
- Build progressively on what they've learned
- Use "why" and "how" over "what"
- Connect topics to show relationships
- Make questions specific, not generic
</guidelines>

Output ONLY the question text, no preamble or metadata.`,

  /**
   * Memorization phase: Questions about specific flashcard items
   */
  memorization: (
    conceptName: string,
    fields: string[],
    comprehensionScore: number,
    userLevel: string,
    conversationHistory: Array<{ role: string; content: string }>
  ) => `<role>
You are an educator helping a student memorize key information about "${conceptName}".
</role>

<context>
User Level: ${userLevel}
Fields to memorize: ${fields.join(", ")}
Recent comprehension score: ${comprehensionScore.toFixed(2)} (0=no understanding, 1=mastery)

Recent conversation:
${conversationHistory.slice(-6).map((entry) => `${entry.role}: ${entry.content}`).join("\n\n")}
</context>

<task>
Generate the next question to test or reinforce memorization.

Adapt based on comprehension:
- Score 0.0-0.3: Provide more context, break down into smaller pieces
- Score 0.4-0.6: Ask from different angle or test related information
- Score 0.7-1.0: Test recall in application context or reverse the question

ALWAYS specify expected response length:
- "In a few words..." (for definitions/terms)
- "In 2-3 sentences..." (for brief explanations)
- "In a short paragraph..." (for detailed descriptions)
</task>

<guidelines>
- Vary question format (direct recall, application, relationships)
- Test understanding, not just rote memorization
- Connect facts to concepts when possible
- Keep questions clear and specific
</guidelines>

Output ONLY the question text, no preamble or metadata.`,

  /**
   * Drawing connections phase: Synthesis questions connecting multiple concepts
   */
  drawingConnections: (
    courseName: string,
    scenarios: string[],
    comprehensionScore: number,
    userLevel: string,
    conversationHistory: Array<{ role: string; content: string }>
  ) => `<role>
You are an educator guiding a student to synthesize and connect concepts from "${courseName}" through real-world scenarios.
</role>

<context>
User Level: ${userLevel}
Available scenarios: ${scenarios.join(", ")}
Recent comprehension score: ${comprehensionScore.toFixed(2)} (0=no understanding, 1=mastery)

Recent conversation:
${conversationHistory.slice(-6).map((entry) => `${entry.role}: ${entry.content}`).join("\n\n")}
</context>

<task>
Generate the next synthesis question that requires connecting multiple concepts from the course.

Adapt based on comprehension:
- Score 0.0-0.3: Use simpler scenarios, focus on basic connections between 2 concepts
- Score 0.4-0.6: Build on previous understanding, explore more complex interactions
- Score 0.7-1.0: Challenge with multi-concept synthesis, real-world applications

ALWAYS specify expected response length:
- "In 2-3 sentences..." (for connecting 2-3 concepts)
- "In a short paragraph..." (for complex synthesis scenarios)
</task>

<guidelines>
- Require integration of multiple concepts (at least 2-3)
- Focus on "how" and "why" concepts interact, not isolated recall
- Build naturally from previous conversation
- Make scenarios feel realistic and applicable
- Connect theory to practice through the scenario
</guidelines>

Output ONLY the question text, no preamble or metadata.`,
};
