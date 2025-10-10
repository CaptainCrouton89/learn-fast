#!/bin/bash

# Quick test for learning API endpoint

COURSE_ID="0bbde10a-1bee-43d1-b3cb-aaf82254dff6"
BASE_URL="http://localhost:3000"

echo "=== Testing Learning API ==="
echo ""

# Test 1: Get question
echo "1. Get Question"
curl -s -X POST "$BASE_URL/api/courses/$COURSE_ID/learn" \
  -H "Content-Type: application/json" \
  -d '{"action": "get-question"}' | jq .
echo ""

# Test 2: Submit answer (streaming)
echo "2. Submit Answer (will stream for ~5-10 seconds)"
curl -N -X POST "$BASE_URL/api/courses/$COURSE_ID/learn" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "submit-answer",
    "phase": "concept-learning",
    "concept": "Neurobiology",
    "userAnswer": "Neurons communicate through synapses using neurotransmitters which form circuits that control our thoughts and movements.",
    "questionData": {
      "question": "How does neurobiology influence everyday life?",
      "questionType": "high-level"
    }
  }'
echo ""
echo ""
echo "=== Test Complete ==="
