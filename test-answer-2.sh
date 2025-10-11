#!/bin/bash

# Test another answer submission
COURSE_ID="e9023956-966d-4b9e-9aba-70bbfa7b20ab"
BASE_URL="http://localhost:3000"

echo "=== Submitting answer to follow-up question ==="
echo ""

# Answer the TANSTAAFL question from the previous response
curl -N -X POST "${BASE_URL}/api/courses/${COURSE_ID}/learn/answer" \
  -H "Content-Type: application/json" \
  -d @- <<'EOF'
{
  "userAnswer": "The phrase means that even when something appears free, there is always a hidden cost - usually in the form of time, opportunity, or trade-offs. For example, a free trial of a streaming service seems free, but the hidden cost is the time spent canceling it before you get charged, the attention they capture to show you ads, or the personal data they collect. You are trading your time, attention, or privacy for the free service.",
  "questionData": {
    "question": "In 2-3 sentences, can you explain how scarcity relates to the idea that there is no such thing as a free lunch and give a real-life example where something that seems free actually has a hidden cost?",
    "questionType": "high-level",
    "targetTopic": "The concept of scarcity as the fundamental economic problem"
  },
  "phase": "high-level",
  "concept": "Scarcity, Needs, and Wants"
}
EOF

echo ""
echo ""
