/**
 * Comprehension Evaluator Tests
 * Run with: npx tsx src/lib/learning/comprehension-evaluator.test.ts
 *
 * Tests AI evaluation outputs for different answer qualities and phases
 *
 * NOTE: These tests make real API calls which cost money and take time.
 * Set SKIP_EXPENSIVE_TESTS=true to skip API-dependent tests.
 */

import { evaluateAnswer } from './comprehension-evaluator';

// Environment flag to skip expensive tests
const SKIP_EXPENSIVE_TESTS = process.env.SKIP_EXPENSIVE_TESTS === 'true';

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

  drawingConnections: {
    phase: 'drawing-connections',
    courseName: 'Introduction to Wine Tasting',
    conceptName: 'Wine Fundamentals',
    topics: ['Wine Varieties', 'Tasting Techniques', 'Regional Classifications'],
    question: 'How do the concepts of terroir, grape variety, and fermentation process work together to create a wine\'s final character?',

    answers: {
      excellent: 'These three elements form an interconnected system where each influences the others. Terroir provides the environmental foundation - soil minerals, climate, and elevation shape how a grape variety expresses itself genetically. The grape variety then interacts with these environmental factors, with some varieties like Pinot Noir being highly terroir-expressive while others like Cabernet are more consistent across regions. The fermentation process acts as the final translator, where decisions about skin contact, temperature, and aging amplify or moderate the characteristics developed during growing. For example, a cool-climate Chardonnay from Burgundy fermented in oak develops completely different flavors than the same varietal from warm California fermented in steel, demonstrating how all three elements must align to create the intended wine profile.',

      good: 'Terroir determines the growing conditions which affect how the grape develops. Different grape varieties respond differently to their terroir. Then the fermentation process brings out or changes these characteristics based on winemaking choices. Together they create the final wine flavor and style.',

      partial: 'Terroir affects the grapes, the grape variety matters for the flavor, and fermentation makes it into wine. They all work together to make the final product.',

      poor: 'I think they\'re all part of making wine. The grapes grow somewhere, they\'re a certain type, and then they get fermented. Not sure how they connect exactly.',

      iDontKnow: 'I don\'t see the connections.',
    },
  },
};

// Edge case test scenarios
const edgeCaseScenarios = {
  emptyAnswer: {
    phase: 'high-level',
    courseName: 'Introduction to Wine Tasting',
    topics: ['Wine basics'],
    question: 'What is tannin in wine?',
    answer: '',
  },

  whitespaceOnly: {
    phase: 'high-level',
    courseName: 'Introduction to Wine Tasting',
    topics: ['Wine basics'],
    question: 'What is tannin in wine?',
    answer: '   \n\t  ',
  },

  veryLongAnswer: {
    phase: 'concept-learning',
    courseName: 'Introduction to Wine Tasting',
    conceptName: 'Wine Chemistry',
    topics: ['Chemical compounds', 'Fermentation science'],
    question: 'In a short paragraph, explain what tannins are.',
    answer: 'Tannins are polyphenolic compounds found in grape skins, seeds, and stems. '.repeat(100) + 'This is an extremely verbose answer that goes on and on repeating the same information over and over without adding meaningful depth or insight. '.repeat(50),
  },

  offTopicAnswer: {
    phase: 'high-level',
    courseName: 'Introduction to Wine Tasting',
    topics: ['Wine basics'],
    question: 'In 2-3 sentences, explain what tannins are in wine.',
    answer: 'I love dogs! They are amazing pets and very loyal companions. My favorite breed is the golden retriever because they are so friendly and playful.',
  },

  gibberishAnswer: {
    phase: 'concept-learning',
    courseName: 'Introduction to Wine Tasting',
    conceptName: 'Wine Chemistry',
    topics: ['Chemical compounds'],
    question: 'Explain the role of acidity in wine.',
    answer: 'Blarg flibber nabbit wozzle splonk. The quantum entanglement of chromatic aberrations in the molecular structure of grapified substances creates a synergistic paradigm shift.',
  },

  answerWithCode: {
    phase: 'high-level',
    courseName: 'Introduction to Programming',
    topics: ['Variables', 'Data types'],
    question: 'In 2-3 sentences, explain what a variable is in programming.',
    answer: 'A variable is a named storage location in memory. For example:\n```python\nname = "John"\nage = 25\n```\nVariables can hold different types of data like strings, numbers, or booleans.',
  },

  answerWithMarkdown: {
    phase: 'concept-learning',
    courseName: 'Introduction to Web Development',
    conceptName: 'HTTP Protocol',
    topics: ['Request methods', 'Status codes'],
    question: 'Explain the difference between GET and POST requests.',
    answer: '# HTTP Methods\n\n**GET** is used to *retrieve* data:\n- Read-only operations\n- Parameters in URL\n- Can be cached\n\n**POST** is used to *send* data:\n1. Create/update operations\n2. Data in request body\n3. Not cached',
  },

  conciseCorrectAnswer: {
    phase: 'high-level',
    courseName: 'Introduction to Physics',
    topics: ['Forces', 'Motion'],
    question: 'In 2-3 sentences, explain Newton\'s First Law.',
    answer: 'Objects in motion stay in motion, objects at rest stay at rest, unless acted upon by a force.',
  },

  verboseCorrectAnswer: {
    phase: 'concept-learning',
    courseName: 'Introduction to Physics',
    conceptName: 'Newton\'s Laws',
    topics: ['Forces', 'Motion', 'Inertia'],
    question: 'In a short paragraph, explain Newton\'s First Law.',
    answer: 'Newton\'s First Law of Motion, also known as the law of inertia, states that an object at rest will remain at rest and an object in motion will continue moving at a constant velocity in a straight line unless acted upon by an external net force. This fundamental principle reveals that objects have a natural tendency to maintain their current state of motion. For instance, a book sitting on a table will not spontaneously start moving on its own, and a hockey puck sliding on ice will keep sliding in the same direction at the same speed until friction or another force acts upon it. This law fundamentally changed our understanding of motion by showing that force is not needed to maintain motion, but rather to change motion. The concept of inertia, which is the resistance of an object to changes in its state of motion, is central to this law and depends on the object\'s mass.',
  },

  partialWithMisconceptions: {
    phase: 'concept-learning',
    courseName: 'Introduction to Biology',
    conceptName: 'Evolution',
    topics: ['Natural selection', 'Adaptation', 'Speciation'],
    question: 'Explain how natural selection works.',
    answer: 'Natural selection is when animals choose to evolve traits they need. For example, giraffes wanted to reach higher leaves so they stretched their necks and passed longer necks to their offspring. The strongest animals survive and the weak ones die, which makes species better over time. Evolution happens because organisms try to adapt to their environment.',
  },

  correctButOverlyTechnical: {
    phase: 'high-level',
    courseName: 'Introduction to Chemistry',
    topics: ['Chemical bonds', 'Molecular structure'],
    question: 'In 2-3 sentences, explain what a covalent bond is.',
    answer: 'A covalent bond forms through the quantum mechanical overlap of atomic orbitals, resulting in the sharing of electron density between nuclei. The bond\'s strength is determined by the extent of orbital overlap and the electronegativity differential between bonding atoms, with sigma bonds exhibiting greater overlap along the internuclear axis compared to pi bonds. The molecular orbital theory describes this as constructive interference of wave functions creating bonding orbitals while destructive interference yields antibonding orbitals.',
  },
};

// Different domain test scenarios
const domainScenarios = {
  programming: {
    phase: 'concept-learning',
    courseName: 'Introduction to Python',
    conceptName: 'Data Structures',
    topics: ['Lists', 'Dictionaries', 'Sets'],
    question: 'In a paragraph, explain when you would use a dictionary versus a list in Python.',
    answer: 'You use a list when you need an ordered collection where position matters, like storing a sequence of events or maintaining a ranking. Lists are best when you\'ll access elements by their index position. Dictionaries are better when you need to look up values by a meaningful key rather than a numeric index. For example, storing user information where you look up data by username, or maintaining a word count where you access counts by the word itself. Dictionaries provide O(1) average lookup time versus O(n) for lists when searching by value.',
  },

  mathematics: {
    phase: 'memorization',
    courseName: 'Calculus I',
    conceptName: 'Derivatives',
    fields: ['Definition', 'Geometric Meaning', 'Common Rules', 'Applications'],
    question: 'What is the power rule for derivatives?',
    answer: 'The power rule states that if f(x) = x^n, then f\'(x) = n*x^(n-1). You bring the exponent down as a coefficient and reduce the exponent by 1. For example, the derivative of x^3 is 3x^2, and the derivative of x^5 is 5x^4.',
  },

  history: {
    phase: 'high-level',
    courseName: 'World War II History',
    topics: ['European Theater', 'Pacific Theater', 'Home Front'],
    question: 'In 2-3 sentences, explain the significance of D-Day.',
    answer: 'D-Day (June 6, 1944) was the Allied invasion of Normandy, France, which opened a western front against Nazi Germany. It was the largest amphibious invasion in history, involving over 150,000 troops landing on five beaches. This operation began the liberation of Western Europe from Nazi occupation and was a turning point in the war.',
  },
};

// Scoring boundary test scenarios
const scoringBoundaryScenarios = {
  shouldScore0_2: {
    phase: 'high-level',
    courseName: 'Introduction to Music Theory',
    topics: ['Notes', 'Scales', 'Chords'],
    question: 'In 2-3 sentences, explain what a major scale is.',
    answer: 'Um, I think it has something to do with music? Maybe it\'s a type of instrument or something musicians use. Not really sure.',
  },

  shouldScore0_4: {
    phase: 'concept-learning',
    courseName: 'Introduction to Economics',
    conceptName: 'Supply and Demand',
    topics: ['Market equilibrium', 'Price mechanisms'],
    question: 'Explain how supply and demand determine prices.',
    answer: 'Supply and demand are about prices. When there\'s more supply, prices change. And demand also affects prices. They work together to set the price.',
  },

  shouldScore0_6: {
    phase: 'concept-learning',
    courseName: 'Introduction to Psychology',
    conceptName: 'Memory Systems',
    topics: ['Short-term memory', 'Long-term memory', 'Working memory'],
    question: 'Explain the difference between short-term and long-term memory.',
    answer: 'Short-term memory is for things you remember for a short time, like a few seconds or minutes. Long-term memory is for things you remember for a long time, like days or years. Short-term memory is limited but long-term memory can hold lots of information.',
  },

  shouldScore0_8: {
    phase: 'memorization',
    courseName: 'Spanish Language',
    conceptName: 'Verb Conjugations',
    fields: ['Present Tense', 'Past Tense', 'Future Tense', 'Irregular Forms'],
    question: 'Conjugate the verb "hablar" (to speak) in present tense.',
    answer: 'Hablo (I speak), hablas (you speak), habla (he/she speaks), hablamos (we speak), hablan (they speak). It\'s a regular -ar verb so it follows the standard pattern.',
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
    const stream = evaluateAnswer(params);
    const result = await stream.object;

    console.log('Evaluation Results:');
    console.log(`  Comprehension Score: ${result.comprehension.toFixed(2)} (${(result.comprehension * 100).toFixed(0)}%)`);
    console.log(`  Target Topic: ${result.targetTopic || 'N/A'}`);
    console.log(`\n  AI Feedback:\n  ${result.response}\n`);

    // Validate score range
    if (result.comprehension < 0 || result.comprehension > 1) {
      console.error(`  ⚠️  WARNING: Score out of range [0-1]: ${result.comprehension}`);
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
    if (result.comprehension < min || result.comprehension > max) {
      console.log(`  ⚠️  NOTE: Score ${result.comprehension.toFixed(2)} outside expected range [${min}, ${max}] for ${answerType} answer`);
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

async function runDrawingConnectionsTests() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  DRAWING-CONNECTIONS PHASE EVALUATION TESTS              ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const scenario = testScenarios.drawingConnections;

  await testEvaluation(scenario, 'excellent', 'Excellent Answer (Expected: 0.8-1.0)');
  await testEvaluation(scenario, 'good', 'Good Answer (Expected: 0.6-0.8)');
  await testEvaluation(scenario, 'partial', 'Partial Answer (Expected: 0.4-0.6)');
  await testEvaluation(scenario, 'poor', 'Poor Answer (Expected: 0.2-0.4)');
  await testEvaluation(scenario, 'iDontKnow', '"I Don\'t See Connections" (Expected: 0.0-0.2)');
}

async function testEdgeCase(
  scenarioKey: keyof typeof edgeCaseScenarios,
  testName: string,
  expectedRange?: [number, number]
) {
  console.log(`\n--- ${testName} ---`);
  const scenario = edgeCaseScenarios[scenarioKey];
  console.log(`Question: ${scenario.question}`);
  console.log(`Answer: ${scenario.answer.length > 200 ? scenario.answer.substring(0, 200) + '...' : scenario.answer}\n`);

  const params: Parameters<typeof evaluateAnswer>[0] = {
    question: scenario.question,
    userAnswer: scenario.answer,
    phase: scenario.phase,
    courseName: scenario.courseName,
    conceptName: 'conceptName' in scenario ? (scenario.conceptName as string) : undefined,
    topics: 'topics' in scenario ? (scenario.topics as string[]) : undefined,
    fields: 'fields' in scenario ? (scenario.fields as string[]) : undefined,
  };

  try {
    const stream = evaluateAnswer(params);
    const result = await stream.object;

    console.log('Evaluation Results:');
    console.log(`  Comprehension Score: ${result.comprehension.toFixed(2)} (${(result.comprehension * 100).toFixed(0)}%)`);
    console.log(`  Target Topic: ${result.targetTopic || 'N/A'}`);
    console.log(`\n  AI Feedback:\n  ${result.response}\n`);

    // Validate score range
    if (result.comprehension < 0 || result.comprehension > 1) {
      console.error(`  ⚠️  WARNING: Score out of range [0-1]: ${result.comprehension}`);
    }

    if (expectedRange) {
      const [min, max] = expectedRange;
      if (result.comprehension < min || result.comprehension > max) {
        console.log(`  ⚠️  NOTE: Score ${result.comprehension.toFixed(2)} outside expected range [${min}, ${max}]`);
      } else {
        console.log(`  ✓ Score within expected range [${min}, ${max}]`);
      }
    }

    return result;
  } catch (error) {
    console.error('  ✗ ERROR:', error);
    throw error;
  }
}

async function runEdgeCaseTests() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  EDGE CASE EVALUATION TESTS                              ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  await testEdgeCase('emptyAnswer', 'Empty Answer (Expected: 0.0-0.2)', [0.0, 0.2]);
  await testEdgeCase('whitespaceOnly', 'Whitespace Only (Expected: 0.0-0.2)', [0.0, 0.2]);
  await testEdgeCase('veryLongAnswer', 'Very Long Answer (1000+ words, repetitive)', [0.0, 0.6]);
  await testEdgeCase('offTopicAnswer', 'Completely Off-Topic Answer (Expected: 0.0-0.2)', [0.0, 0.2]);
  await testEdgeCase('gibberishAnswer', 'Nonsensical/Gibberish Answer (Expected: 0.0-0.2)', [0.0, 0.2]);
  await testEdgeCase('answerWithCode', 'Answer with Code Blocks', [0.6, 1.0]);
  await testEdgeCase('answerWithMarkdown', 'Answer with Markdown Formatting', [0.6, 1.0]);
  await testEdgeCase('conciseCorrectAnswer', 'Very Concise Correct Answer', [0.6, 1.0]);
  await testEdgeCase('verboseCorrectAnswer', 'Verbose But Correct Answer', [0.7, 1.0]);
  await testEdgeCase('partialWithMisconceptions', 'Partial Understanding with Misconceptions (Expected: 0.2-0.5)', [0.2, 0.5]);
  await testEdgeCase('correctButOverlyTechnical', 'Correct but Overly Technical for Beginner Level', [0.4, 0.9]);
}

async function testDomainScenario(
  scenarioKey: keyof typeof domainScenarios,
  testName: string
) {
  console.log(`\n--- ${testName} ---`);
  const scenario = domainScenarios[scenarioKey];
  console.log(`Course: ${scenario.courseName}`);
  console.log(`Question: ${scenario.question}`);
  console.log(`Answer: ${scenario.answer}\n`);

  const params: Parameters<typeof evaluateAnswer>[0] = {
    question: scenario.question,
    userAnswer: scenario.answer,
    phase: scenario.phase,
    courseName: scenario.courseName,
    conceptName: 'conceptName' in scenario ? (scenario.conceptName as string) : undefined,
    topics: 'topics' in scenario ? (scenario.topics as string[]) : undefined,
    fields: 'fields' in scenario ? (scenario.fields as string[]) : undefined,
  };

  try {
    const stream = evaluateAnswer(params);
    const result = await stream.object;

    console.log('Evaluation Results:');
    console.log(`  Comprehension Score: ${result.comprehension.toFixed(2)} (${(result.comprehension * 100).toFixed(0)}%)`);
    console.log(`  Target Topic: ${result.targetTopic || 'N/A'}`);
    console.log(`\n  AI Feedback:\n  ${result.response}\n`);

    // These should generally score well (0.6+)
    if (result.comprehension < 0.6) {
      console.log(`  ⚠️  NOTE: Domain-specific answer scored lower than expected: ${result.comprehension.toFixed(2)}`);
    } else {
      console.log(`  ✓ Score indicates good understanding: ${result.comprehension.toFixed(2)}`);
    }

    return result;
  } catch (error) {
    console.error('  ✗ ERROR:', error);
    throw error;
  }
}

async function runDomainTests() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  DIFFERENT DOMAIN EVALUATION TESTS                       ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  await testDomainScenario('programming', 'Programming: Python Data Structures');
  await testDomainScenario('mathematics', 'Mathematics: Calculus Derivatives');
  await testDomainScenario('history', 'History: World War II');
}

async function testScoringBoundary(
  scenarioKey: keyof typeof scoringBoundaryScenarios,
  testName: string,
  expectedRange: [number, number]
) {
  console.log(`\n--- ${testName} ---`);
  const scenario = scoringBoundaryScenarios[scenarioKey];
  console.log(`Question: ${scenario.question}`);
  console.log(`Answer: ${scenario.answer}\n`);

  const params: Parameters<typeof evaluateAnswer>[0] = {
    question: scenario.question,
    userAnswer: scenario.answer,
    phase: scenario.phase,
    courseName: scenario.courseName,
    conceptName: 'conceptName' in scenario ? (scenario.conceptName as string) : undefined,
    topics: 'topics' in scenario ? (scenario.topics as string[]) : undefined,
    fields: 'fields' in scenario ? (scenario.fields as string[]) : undefined,
  };

  try {
    const stream = evaluateAnswer(params);
    const result = await stream.object;

    console.log('Evaluation Results:');
    console.log(`  Comprehension Score: ${result.comprehension.toFixed(2)} (${(result.comprehension * 100).toFixed(0)}%)`);
    console.log(`  Target Topic: ${result.targetTopic || 'N/A'}`);
    console.log(`\n  AI Feedback:\n  ${result.response}\n`);

    const [min, max] = expectedRange;
    if (result.comprehension < min || result.comprehension > max) {
      console.log(`  ⚠️  SCORING ISSUE: Score ${result.comprehension.toFixed(2)} outside expected range [${min}, ${max}]`);
    } else {
      console.log(`  ✓ Score calibrated correctly: ${result.comprehension.toFixed(2)} within [${min}, ${max}]`);
    }

    return result;
  } catch (error) {
    console.error('  ✗ ERROR:', error);
    throw error;
  }
}

async function runScoringBoundaryTests() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  SCORING BOUNDARY CALIBRATION TESTS                      ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  await testScoringBoundary('shouldScore0_2', 'Should Score 0.0-0.2: Minimal Understanding', [0.0, 0.2]);
  await testScoringBoundary('shouldScore0_4', 'Should Score 0.2-0.4: Basic Awareness', [0.2, 0.4]);
  await testScoringBoundary('shouldScore0_6', 'Should Score 0.4-0.6: Partial Understanding', [0.4, 0.6]);
  await testScoringBoundary('shouldScore0_8', 'Should Score 0.7-0.8: Good Understanding', [0.7, 0.8]);
}

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Comprehension Evaluator Test Suite                      ║');
  console.log('║  Comparing AI evaluation across answer qualities         ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  if (SKIP_EXPENSIVE_TESTS) {
    console.log('\n⚠️  SKIP_EXPENSIVE_TESTS=true - Skipping all API-dependent tests');
    console.log('Set SKIP_EXPENSIVE_TESTS=false to run full test suite\n');
    return;
  }

  const startTime = Date.now();
  let testCount = 0;

  try {
    await runHighLevelTests();
    testCount += 5;
    console.log('\n✓ High-level phase tests completed\n');

    await runConceptLearningTests();
    testCount += 5;
    console.log('\n✓ Concept-learning phase tests completed\n');

    await runMemorizationTests();
    testCount += 5;
    console.log('\n✓ Memorization phase tests completed\n');

    await runDrawingConnectionsTests();
    testCount += 5;
    console.log('\n✓ Drawing-connections phase tests completed\n');

    await runEdgeCaseTests();
    testCount += 11;
    console.log('\n✓ Edge case tests completed\n');

    await runDomainTests();
    testCount += 3;
    console.log('\n✓ Different domain tests completed\n');

    await runScoringBoundaryTests();
    testCount += 4;
    console.log('\n✓ Scoring boundary calibration tests completed\n');

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`All ${testCount} evaluation tests completed!`);
    console.log(`Total time: ${duration}s`);
    console.log('═══════════════════════════════════════════════════════════\n');
  } catch (error) {
    console.error('\n✗ Tests failed:', error);
    process.exit(1);
  }
}

async function runQuickTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Quick Test Suite (Basic Functionality)                  ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    // Run just one test from each category to verify functionality
    const scenario = testScenarios.highLevel;
    await testEvaluation(scenario, 'excellent', 'High-level: Excellent Answer');

    const conceptScenario = testScenarios.conceptLearning;
    await testEvaluation(conceptScenario, 'good', 'Concept-learning: Good Answer');

    await testEdgeCase('emptyAnswer', 'Edge Case: Empty Answer', [0.0, 0.2]);

    console.log('\n✓ Quick tests completed - Basic functionality verified\n');
  } catch (error) {
    console.error('\n✗ Quick tests failed:', error);
    process.exit(1);
  }
}

// Run tests if executed directly
if (require.main === module) {
  const args = process.argv.slice(2);
  const isQuickMode = args.includes('--quick');

  if (isQuickMode) {
    runQuickTests().catch(console.error);
  } else {
    runAllTests().catch(console.error);
  }
}

export {
  runHighLevelTests,
  runConceptLearningTests,
  runMemorizationTests,
  runDrawingConnectionsTests,
  runEdgeCaseTests,
  runDomainTests,
  runScoringBoundaryTests,
  runQuickTests,
  runAllTests,
};
