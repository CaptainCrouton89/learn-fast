#!/bin/bash

# Test script for context-question endpoint
# Requires: NEXT_PUBLIC_DISABLE_AUTH=true in .env.local

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

BASE_URL="http://localhost:3000"
COURSE_ID="a4f7c84f-12bf-40c1-aa0a-2bbb0bfe6d4a" # Replace with valid course ID

echo "Testing Context Question Endpoint"
echo "=================================="
echo ""

# Test 1: Valid request with highlighted text
echo "Test 1: Valid context question request"
echo "---------------------------------------"

curl -N -X POST "$BASE_URL/api/courses/$COURSE_ID/learn/context-question" \
  -H "Content-Type: application/json" \
  -d '{
    "highlightedText": "spaced repetition",
    "fullMessage": "The system uses spaced repetition to optimize your learning schedule.",
    "messageType": "feedback",
    "courseMetadata": {
      "depth": "standard",
      "timeAvailable": "1hour",
      "topic": "Learning Science"
    },
    "contextThread": [
      {
        "question": "What is spaced repetition?",
        "response": "A learning technique that schedules reviews at increasing intervals."
      }
    ]
  }'

echo ""
echo ""

# Test 2: Invalid request (missing required field)
echo "Test 2: Invalid request (should return 400)"
echo "--------------------------------------------"

RESPONSE=$(curl -s -X POST "$BASE_URL/api/courses/$COURSE_ID/learn/context-question" \
  -H "Content-Type: application/json" \
  -d '{
    "highlightedText": "test",
    "messageType": "question"
  }')

if echo "$RESPONSE" | grep -q "error"; then
  echo -e "${GREEN}✓ Validation working correctly${NC}"
  echo "$RESPONSE"
else
  echo -e "${RED}✗ Validation failed${NC}"
  echo "$RESPONSE"
fi

echo ""
echo ""

# Test 3: Different depth levels
echo "Test 3: Comprehensive depth level"
echo "----------------------------------"

curl -N -X POST "$BASE_URL/api/courses/$COURSE_ID/learn/context-question" \
  -H "Content-Type: application/json" \
  -d '{
    "highlightedText": "SM-2 algorithm",
    "fullMessage": "The flashcard system implements the SM-2 algorithm for optimal scheduling.",
    "messageType": "answer",
    "courseMetadata": {
      "depth": "comprehensive",
      "timeAvailable": "1week",
      "topic": "Spaced Repetition Systems"
    },
    "contextThread": []
  }'

echo ""
echo ""
echo "=================================="
echo "Tests complete!"
