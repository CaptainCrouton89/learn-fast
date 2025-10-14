/**
 * Test Fixtures
 * Shared sample data for testing learning system
 */

import type { CourseJSON, CourseProgress } from '@/types/course';

export const sampleWineCourse: CourseJSON = {
  name: 'Introduction to Wine Tasting',
  backgroundKnowledge: [
    { term: 'Tannin', type: 'vocabulary' },
    { term: 'Terroir', type: 'concept' },
    { term: 'Aroma vs Bouquet', type: 'vocabulary' },
  ],
  concepts: [
    {
      name: 'Wine Varieties',
      'high-level': [
        'Red vs White wine characteristics',
        'Common grape varieties',
        'Regional classifications',
      ],
      memorize: {
        fields: ['Varietal', 'Region', 'Flavor Profile', 'Food Pairing'],
        items: ['Cabernet Sauvignon', 'Chardonnay', 'Pinot Noir', 'Sauvignon Blanc'],
      },
    },
    {
      name: 'Tasting Techniques',
      'high-level': [
        'Visual inspection methods',
        'Aroma identification',
        'Palate evaluation',
      ],
      memorize: {
        fields: ['Technique', 'Purpose', 'Key Indicators'],
        items: ['Swirl and sniff', 'Color assessment', 'Finish evaluation'],
      },
    },
  ],
  'drawing-connections': [
    'How does terroir affect flavor profiles across different varietals?',
    'Compare tasting notes for wines from warm vs cool climates',
  ],
  metadata: {
    version: '1.0',
    generatedBy: 'test-fixtures',
    totalEstimatedHours: 2,
  },
};

export const sampleProgrammingCourse: CourseJSON = {
  name: 'TypeScript Fundamentals',
  backgroundKnowledge: [
    { term: 'Type System', type: 'concept' },
    { term: 'Compiler', type: 'vocabulary' },
    { term: 'Type Inference', type: 'concept' },
  ],
  concepts: [
    {
      name: 'Type System',
      'high-level': [
        'Static vs dynamic typing',
        'Type inference',
        'Structural typing',
      ],
      memorize: {
        fields: ['Type', 'Syntax', 'Use Case'],
        items: ['string', 'number', 'boolean', 'object', 'array'],
      },
    },
    {
      name: 'Generics',
      'high-level': [
        'Generic functions',
        'Generic interfaces',
        'Constraints',
      ],
      memorize: {
        fields: ['Pattern', 'Syntax', 'Example'],
        items: ['Array<T>', 'Promise<T>', 'Record<K,V>'],
      },
    },
  ],
  'drawing-connections': [
    'How do generics enable type-safe reusable code?',
    'Compare union types vs generics for flexible function signatures',
  ],
  metadata: {
    version: '1.0',
    generatedBy: 'test-fixtures',
    totalEstimatedHours: 4,
  },
};

export const sampleAnswers = {
  wine: {
    excellent:
      'Red wines are made by fermenting grape juice with skins, seeds, and stems, which gives them tannins and deeper color. White wines are typically made from juice only, without skin contact, resulting in lighter colors and crisper flavors. The fermentation process and grape varieties used are the primary factors that differentiate them.',
    good: 'Red wines come from grapes fermented with their skins which makes them darker. White wines are made without the skins so they are lighter. Red wines have more tannins.',
    partial: 'Red wine is darker and white wine is lighter. They taste different.',
    poor: 'I think red wine comes from red grapes and white from white grapes?',
    iDontKnow: 'I have no idea.',
  },

  typescript: {
    excellent:
      'Static typing allows TypeScript to catch type errors at compile time rather than runtime. The compiler analyzes type annotations and inferred types to verify that operations are valid for the given types. This prevents common bugs like accessing properties that don\'t exist, passing wrong argument types, or assigning incompatible values. For example, if a function expects a number but receives a string, TypeScript will flag this error before the code runs.',
    good: 'Static typing means TypeScript checks your types before the code runs. This catches errors early like using the wrong type for a variable or function parameter.',
    partial: 'Static typing checks types before running the code. It helps find errors.',
    poor: 'I think static typing has something to do with types being fixed?',
    iDontKnow: 'I don\'t know.',
  },
};

/**
 * Create a minimal CourseProgress object for testing
 */
export function createMockCourseProgress(
  overrides: Partial<CourseProgress> = {}
): CourseProgress {
  return {
    id: 'test-progress-id',
    user_id: 'test-user-id',
    course_id: 'test-course-id',
    current_phase: 'initialization',
    current_module: 0,
    current_lesson: 0,
    current_concept: null,
    session_memory: null,
    performance: null,
    concepts_progress: null,
    background_knowledge_progress: null,
    connections_progress: null,
    started_at: new Date().toISOString(),
    last_accessed_at: new Date().toISOString(),
    completed_at: null,
    completed_lessons: null,
    completed_modules: null,
    existing_understanding: null,
    time_available: null,
    ...overrides,
  };
}
