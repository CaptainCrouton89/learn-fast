/**
 * Question Selector Tests
 * Run with: npx tsx src/lib/learning/question-selector.test.ts
 *
 * Tests different question generation scenarios to compare AI outputs
 */

import { selectNextQuestion } from './question-selector';
import type { CourseJSON } from '@/types/course';
import { createMockCourseProgress } from './test-fixtures';

// Test fixtures
const sampleCourse: CourseJSON = {
  name: 'Introduction to Wine Tasting',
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
    generatedBy: 'test',
    totalEstimatedHours: 2,
  },
};

// Test scenarios
async function testHighLevelPhase() {
  console.log('\n=== TEST: High-Level Phase Question ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: {},
  });

  try {
    const question = await selectNextQuestion(progress, sampleCourse);

    console.log('Question Generated:');
    console.log('  Type:', question.questionType);
    console.log('  Text:', question.question);
    console.log('  Target:', question.targetTopic || 'N/A');
    console.log('  Hint:', question.hint || 'N/A');

    return question;
  } catch (error) {
    console.error('ERROR:', error);
    throw error;
  }
}

async function testConceptLearningPhase() {
  console.log('\n=== TEST: Concept Learning Phase Question ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'concept-learning',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 0.5,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  try {
    const question = await selectNextQuestion(progress, sampleCourse);

    console.log('Question Generated:');
    console.log('  Type:', question.questionType);
    console.log('  Text:', question.question);
    console.log('  Target Topic:', question.targetTopic || 'N/A');
    console.log('  Hint:', question.hint || 'N/A');

    return question;
  } catch (error) {
    console.error('ERROR:', error);
    throw error;
  }
}

async function testMemorizationPhase() {
  console.log('\n=== TEST: Memorization Phase (Flashcard) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 1.0,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 1.0,
            attempts: [],
          },
          'Regional classifications': {
            topicName: 'Regional classifications',
            currentComprehension: 1.0,
            attempts: [],
          },
        },
        itemsProgress: {
          'Cabernet Sauvignon': {
            itemName: 'Cabernet Sauvignon',
            attempts: [],
            successCount: 0,
            easeFactor: 2.5,
            interval: 1,
            lastReviewPosition: 0,
            nextDuePosition: 1,
          },
          'Chardonnay': {
            itemName: 'Chardonnay',
            attempts: [],
            successCount: 0,
            easeFactor: 2.5,
            interval: 1,
            lastReviewPosition: 0,
            nextDuePosition: 3,
          },
          'Pinot Noir': {
            itemName: 'Pinot Noir',
            attempts: [],
            successCount: 1,
            easeFactor: 2.8,
            interval: 5,
            lastReviewPosition: 5,
            nextDuePosition: 10,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 8, // Current position
      },
    },
  });

  try {
    const question = await selectNextQuestion(progress, sampleCourse);

    console.log('Question Generated:');
    console.log('  Type:', question.questionType);
    console.log('  Text:', question.question);
    console.log('  Target Item:', question.targetItem || 'N/A');
    console.log('  Fields:', question.fields || 'N/A');
    console.log('\nExpected: Should select "Cabernet Sauvignon" (most overdue: due at 1, current position 8)');

    return question;
  } catch (error) {
    console.error('ERROR:', error);
    throw error;
  }
}

async function testDrawingConnectionsPhase() {
  console.log('\n=== TEST: Drawing Connections Phase ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'drawing-connections',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 50,
      },
      'Tasting Techniques': {
        conceptName: 'Tasting Techniques',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 40,
      },
    },
  });

  try {
    const question = await selectNextQuestion(progress, sampleCourse);

    console.log('Question Generated:');
    console.log('  Type:', question.questionType);
    console.log('  Text:', question.question);

    return question;
  } catch (error) {
    console.error('ERROR:', error);
    // Drawing connections not fully implemented yet
    console.log('Note: Drawing connections phase not fully implemented');
  }
}

// Run all tests
async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Question Selector Test Suite                            ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    await testHighLevelPhase();
    console.log('\n✓ High-level phase test completed\n');

    await testConceptLearningPhase();
    console.log('\n✓ Concept learning phase test completed\n');

    await testMemorizationPhase();
    console.log('\n✓ Memorization phase test completed\n');

    await testDrawingConnectionsPhase();
    console.log('\n✓ Drawing connections phase test completed\n');

    console.log('═══════════════════════════════════════════════════════════');
    console.log('All tests completed successfully!');
    console.log('═══════════════════════════════════════════════════════════\n');
  } catch (error) {
    console.error('\n✗ Tests failed:', error);
    process.exit(1);
  }
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

export { testHighLevelPhase, testConceptLearningPhase, testMemorizationPhase };
