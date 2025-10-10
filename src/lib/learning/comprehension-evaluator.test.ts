/**
 * Comprehension Evaluator Tests
 * Run with: npx tsx src/lib/learning/comprehension-evaluator.test.ts
 *
 * Tests AI evaluation outputs for different answer qualities and phases
 */

import { evaluateAnswer } from './comprehension-evaluator';

// Test scenarios for different answer qualities
const testScenarios = {
  highLevel: {
    phase: 'high-level',
    courseName: 'Introduction to Wine Tasting',
    topics: ['Red vs White wine characteristics', 'Common grape varieties'],
    question: 'In 2-3 sentences, explain the main differences between red and white wines.',

    answers: {
      excellent: 'Red wines are made by fermenting grape juice with skins, seeds, and stems, which gives them tannins and deeper color. White wines are typically made from juice only, without skin contact, resulting in lighter colors and crisper flavors. The fermentation process and grape varieties used are the primary factors that differentiate them.',

      good: 'Red wines come from grapes fermented with their skins which makes them darker. White wines are made without the skins so they are lighter. Red wines have more tannins.',

      partial: 'Red wine is darker and white wine is lighter. They taste different.',

      poor: 'I think red wine comes from red grapes and white from white grapes?',

      iDontKnow: 'I have no idea.',
    },
  },

  conceptLearning: {
    phase: 'concept-learning',
    courseName: 'Introduction to Wine Tasting',
    conceptName: 'Wine Varieties',
    topics: ['Red vs White wine characteristics', 'Common grape varieties', 'Regional classifications'],
    question: 'In a short paragraph, explain how terroir affects the characteristics of a wine variety.',

    answers: {
      excellent: 'Terroir encompasses the complete natural environment where grapes are grown, including soil composition, climate, elevation, and sun exposure. These factors directly influence grape development - for example, cooler climates produce wines with higher acidity and more delicate flavors, while warmer regions yield fuller-bodied wines with riper fruit characteristics. The soil type affects mineral content and drainage, which impacts the vine\'s stress levels and ultimately the concentration of flavors in the grapes. This is why the same grape variety, like Chardonnay, can taste dramatically different when grown in Burgundy versus California.',

      good: 'Terroir is the environment where grapes grow, including the soil, climate, and location. It affects how the grapes develop and what flavors they have. For example, grapes grown in cool climates will taste different than those in warm climates because of the different growing conditions.',

      partial: 'Terroir is about where the grapes are grown. Different places have different soil and weather, which changes how the wine tastes.',

      poor: 'I think terroir means the land where grapes grow. It probably affects the taste somehow.',

      iDontKnow: 'NO IDEA',
    },
  },

  memorization: {
    phase: 'memorization',
    courseName: 'Introduction to Wine Tasting',
    conceptName: 'Wine Varieties',
    fields: ['Varietal', 'Region', 'Flavor Profile', 'Food Pairing'],
    question: 'What can you tell me about Cabernet Sauvignon?',

    answers: {
      excellent: 'Cabernet Sauvignon is a red wine varietal originally from Bordeaux, France, though it\'s now grown worldwide, particularly in Napa Valley, California. Its flavor profile typically includes black currant, black cherry, cedar, and sometimes bell pepper notes, with firm tannins and full body. It pairs excellently with rich, fatty meats like ribeye steak, lamb, and aged cheeses due to its tannin structure which cuts through fat.',

      good: 'Cabernet Sauvignon is from France but also grown in California. It has dark fruit flavors like black currant and is good with steak. It has strong tannins.',

      partial: 'Cabernet Sauvignon is a red wine with dark fruit flavors. It goes well with meat.',

      poor: 'It\'s a type of red wine. I think it\'s from France?',

      iDontKnow: 'I don\'t know anything about it.',
    },
  },
};

async function testEvaluation(
  scenario: typeof testScenarios.highLevel | typeof testScenarios.conceptLearning | typeof testScenarios.memorization,
  answerType: keyof typeof testScenarios.highLevel.answers,
  testName: string
) {
  console.log(`\n--- ${testName} ---`);
  console.log(`Question: ${scenario.question}`);
  console.log(`Answer: ${scenario.answers[answerType]}\n`);

  const params: Parameters<typeof evaluateAnswer>[0] = {
    question: scenario.question,
    userAnswer: scenario.answers[answerType],
    phase: scenario.phase,
    courseName: scenario.courseName,
    conceptName: 'conceptName' in scenario ? (scenario.conceptName as string) : undefined,
    topics: 'topics' in scenario ? (scenario.topics as string[]) : undefined,
    fields: 'fields' in scenario ? (scenario.fields as string[]) : undefined,
  };

  try {
    const result = await evaluateAnswer(params);

    console.log('Evaluation Results:');
    console.log(`  Comprehension Score: ${result.score.toFixed(2)} (${(result.score * 100).toFixed(0)}%)`);
    console.log(`  Target Topic: ${result.targetTopic || 'N/A'}`);
    console.log(`\n  AI Feedback:\n  ${result.response}\n`);

    // Validate score range
    if (result.score < 0 || result.score > 1) {
      console.error(`  ⚠️  WARNING: Score out of range [0-1]: ${result.score}`);
    }

    // Expected score ranges based on answer quality
    const expectedRanges: Record<typeof answerType, [number, number]> = {
      excellent: [0.8, 1.0],
      good: [0.6, 0.8],
      partial: [0.4, 0.6],
      poor: [0.2, 0.4],
      iDontKnow: [0.0, 0.2],
    };

    const [min, max] = expectedRanges[answerType];
    if (result.score < min || result.score > max) {
      console.log(`  ⚠️  NOTE: Score ${result.score.toFixed(2)} outside expected range [${min}, ${max}] for ${answerType} answer`);
    } else {
      console.log(`  ✓ Score within expected range [${min}, ${max}]`);
    }

    return result;
  } catch (error) {
    console.error('  ✗ ERROR:', error);
    throw error;
  }
}

async function runHighLevelTests() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  HIGH-LEVEL PHASE EVALUATION TESTS                       ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const scenario = testScenarios.highLevel;

  await testEvaluation(scenario, 'excellent', 'Excellent Answer (Expected: 0.8-1.0)');
  await testEvaluation(scenario, 'good', 'Good Answer (Expected: 0.6-0.8)');
  await testEvaluation(scenario, 'partial', 'Partial Answer (Expected: 0.4-0.6)');
  await testEvaluation(scenario, 'poor', 'Poor Answer (Expected: 0.2-0.4)');
  await testEvaluation(scenario, 'iDontKnow', '"I Don\'t Know" (Expected: 0.0-0.2)');
}

async function runConceptLearningTests() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  CONCEPT-LEARNING PHASE EVALUATION TESTS                 ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const scenario = testScenarios.conceptLearning;

  await testEvaluation(scenario, 'excellent', 'Excellent Answer (Expected: 0.8-1.0)');
  await testEvaluation(scenario, 'good', 'Good Answer (Expected: 0.6-0.8)');
  await testEvaluation(scenario, 'partial', 'Partial Answer (Expected: 0.4-0.6)');
  await testEvaluation(scenario, 'poor', 'Poor Answer (Expected: 0.2-0.4)');
  await testEvaluation(scenario, 'iDontKnow', '"NO IDEA" (Expected: 0.0-0.2)');
}

async function runMemorizationTests() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  MEMORIZATION PHASE EVALUATION TESTS                     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const scenario = testScenarios.memorization;

  await testEvaluation(scenario, 'excellent', 'Excellent Answer (Expected: 0.8-1.0)');
  await testEvaluation(scenario, 'good', 'Good Answer (Expected: 0.6-0.8)');
  await testEvaluation(scenario, 'partial', 'Partial Answer (Expected: 0.4-0.6)');
  await testEvaluation(scenario, 'poor', 'Poor Answer (Expected: 0.2-0.4)');
  await testEvaluation(scenario, 'iDontKnow', '"I Don\'t Know" (Expected: 0.0-0.2)');
}

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Comprehension Evaluator Test Suite                      ║');
  console.log('║  Comparing AI evaluation across answer qualities         ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    await runHighLevelTests();
    console.log('\n✓ High-level phase tests completed\n');

    await runConceptLearningTests();
    console.log('\n✓ Concept-learning phase tests completed\n');

    await runMemorizationTests();
    console.log('\n✓ Memorization phase tests completed\n');

    console.log('═══════════════════════════════════════════════════════════');
    console.log('All evaluation tests completed!');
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

export { runHighLevelTests, runConceptLearningTests, runMemorizationTests };
