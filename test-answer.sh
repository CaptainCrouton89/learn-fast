#!/bin/bash

# Test answer submission for economics course
COURSE_ID="e9023956-966d-4b9e-9aba-70bbfa7b20ab"
BASE_URL="http://localhost:3000"

echo "=== Getting next question ==="
QUESTION_RESPONSE=$(curl -s "${BASE_URL}/api/courses/${COURSE_ID}/learn/question")
echo "$QUESTION_RESPONSE" | jq '.'

# Save to temp file for easier parsing
echo "$QUESTION_RESPONSE" > /tmp/question.json

echo ""
echo "=== Submitting answer ==="
echo ""

# Submit answer and watch SSE stream
curl -N -X POST "${BASE_URL}/api/courses/${COURSE_ID}/learn/answer" \
  -H "Content-Type: application/json" \
  -d @- <<'EOF'
{
  "userAnswer": "I recently decided to buy coffee at a café instead of making it at home. I'd classify it as a want, not a need, since I could make coffee at home much cheaper. However, if I was exhausted and had an important meeting, the context might shift it toward a need for productivity and mental clarity.",
  "questionData": {
    "question": "Why this matters: Distinguishing needs from wants helps you prioritize scarce resources.\n\nQuestion (In 2-3 sentences): Think of a recent decision to buy or skip something. How would you classify it as a need or a want, and how might the context (budget, obligations, health) shift that classification?",
    "questionType": "high-level",
    "targetTopic": "Distinguishing between needs and wants"
  },
  "phase": "high-level",
  "concept": "Scarcity, Needs, and Wants"
}
EOF
