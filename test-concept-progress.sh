#!/bin/bash

# Test script to verify concept understanding scores are updated
# Uses the split endpoint architecture (GET /question, POST /answer)

COURSE_ID="0bbde10a-1bee-43d1-b3cb-aaf82254dff6"
BASE_URL="http://localhost:3000"

echo "=== Testing Concept Progress Updates ==="
echo ""

# Step 1: Get current progress state BEFORE answer
echo "1. Getting initial progress state..."
INITIAL_PROGRESS=$(curl -s "$BASE_URL/api/courses/$COURSE_ID/progress")
echo "$INITIAL_PROGRESS" | jq '.data.concepts_progress' > /tmp/progress_before.json
echo "Initial concepts_progress saved to /tmp/progress_before.json"
echo ""

# Step 2: Get next question
echo "2. Getting next question..."
QUESTION_RESPONSE=$(curl -s "$BASE_URL/api/courses/$COURSE_ID/learn/question")
echo "$QUESTION_RESPONSE" | jq '.'

CONCEPT=$(echo "$QUESTION_RESPONSE" | jq -r '.concept')
QUESTION=$(echo "$QUESTION_RESPONSE" | jq -r '.question')
QUESTION_TYPE=$(echo "$QUESTION_RESPONSE" | jq -r '.questionType')

echo ""
echo "Concept: $CONCEPT"
echo "Question Type: $QUESTION_TYPE"
echo ""

# Step 3: Submit answer
echo "3. Submitting answer (streaming response)..."
echo "Answer: 'Neurons communicate through synapses using electrical and chemical signals.'"
echo ""

curl -N "$BASE_URL/api/courses/$COURSE_ID/learn/answer" \
  -H "Content-Type: application/json" \
  -d "{
    \"phase\": \"high-level\",
    \"concept\": \"$CONCEPT\",
    \"userAnswer\": \"Neurons communicate through synapses using electrical and chemical signals that propagate through networks to enable thought and behavior.\",
    \"questionData\": {
      \"question\": $(echo "$QUESTION" | jq -Rs .),
      \"questionType\": \"$QUESTION_TYPE\",
      \"concept\": \"$CONCEPT\"
    }
  }" 2>&1 | while IFS= read -r line; do
    if [[ $line == data:* ]]; then
      # Extract JSON after "data: "
      json_data="${line#data: }"

      # Skip [DONE] marker
      if [[ $json_data == "[DONE]" ]]; then
        echo ""
        echo "Stream complete"
        continue
      fi

      # Parse event type
      event_type=$(echo "$json_data" | jq -r '.type // empty')

      case "$event_type" in
        "text-delta")
          # Print feedback text without newline
          content=$(echo "$json_data" | jq -r '.content // empty')
          echo -n "$content"
          ;;
        "score")
          score=$(echo "$json_data" | jq -r '.score // empty')
          echo ""
          echo ""
          echo "📊 Score received: $score"
          echo ""
          ;;
        "question-delta")
          # Collect follow-up question
          content=$(echo "$json_data" | jq -r '.content // empty')
          echo -n "$content"
          ;;
        "metadata")
          echo ""
          echo ""
          echo "✅ Metadata received:"
          echo "$json_data" | jq '.'
          ;;
      esac
    fi
  done

echo ""
echo ""

# Step 4: Get progress state AFTER answer
echo "4. Getting updated progress state..."
sleep 1  # Brief delay to ensure DB update completes
UPDATED_PROGRESS=$(curl -s "$BASE_URL/api/courses/$COURSE_ID/progress")
echo "$UPDATED_PROGRESS" | jq '.data.concepts_progress' > /tmp/progress_after.json
echo "Updated concepts_progress saved to /tmp/progress_after.json"
echo ""

# Step 5: Compare progress
echo "5. Comparing progress updates..."
echo ""
echo "=== BEFORE ==="
cat /tmp/progress_before.json | jq ".[\"$CONCEPT\"]"
echo ""
echo "=== AFTER ==="
cat /tmp/progress_after.json | jq ".[\"$CONCEPT\"]"
echo ""

# Step 6: Verify update
echo "6. Verification:"
TOPIC_PROGRESS_BEFORE=$(cat /tmp/progress_before.json | jq ".[\"$CONCEPT\"].topicProgress // {}" | jq 'length')
TOPIC_PROGRESS_AFTER=$(cat /tmp/progress_after.json | jq ".[\"$CONCEPT\"].topicProgress // {}" | jq 'length')

if [ "$TOPIC_PROGRESS_AFTER" -gt "$TOPIC_PROGRESS_BEFORE" ]; then
  echo "✅ SUCCESS: Topic progress was updated!"
  echo "   Topics tracked before: $TOPIC_PROGRESS_BEFORE"
  echo "   Topics tracked after: $TOPIC_PROGRESS_AFTER"
else
  echo "⚠️  WARNING: No new topic progress detected"
  echo "   Topics before: $TOPIC_PROGRESS_BEFORE"
  echo "   Topics after: $TOPIC_PROGRESS_AFTER"
  echo ""
  echo "This might be expected if:"
  echo "  - The question type was 'flashcard' (doesn't track topic progress)"
  echo "  - The same topic was already tracked"
fi

echo ""
echo "=== Test Complete ==="
