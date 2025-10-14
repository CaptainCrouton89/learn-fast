/**
 * Skip Phase API Endpoint
 * Allows users to skip a learning phase and mark it as complete
 */

import { createClient } from '@/utils/supabase/server';
import { getDevUser, shouldBypassAuth } from '@/lib/auth/dev-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const SkipPhaseRequestSchema = z.object({
  currentPhase: z.string(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId } = await context.params;
    const supabase = await createClient();

    // Check authentication
    let user;

    if (shouldBypassAuth()) {
      user = getDevUser();
    } else {
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      user = authUser;
    }

    // Parse request body
    const body = await req.json();
    const { currentPhase } = SkipPhaseRequestSchema.parse(body);

    // Fetch current progress
    const { data: progress, error: progressError } = await supabase
      .from('course_progress')
      .select('*')
      .eq('course_id', courseId)
      .eq('user_id', user.id)
      .single();

    if (progressError || !progress) {
      return NextResponse.json({ error: 'Progress not found' }, { status: 404 });
    }

    // Fetch course data to get background knowledge and concepts
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('course_data')
      .eq('id', courseId)
      .single();

    if (courseError || !course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const courseData = course.course_data as any;

    // Calculate the correct next phase based on current phase and course structure
    let nextPhase: string;

    switch (currentPhase) {
      case 'initialization':
      case 'background-knowledge':
        nextPhase = 'concept-learning';
        break;

      case 'concept-learning':
        nextPhase = 'memorization';
        break;

      case 'memorization': {
        // Check if there are more concepts after current one
        const currentConceptName = progress.current_concept;
        if (!currentConceptName) {
          throw new Error('No current concept set during memorization phase');
        }

        const currentIndex = courseData.concepts.findIndex(
          (c: any) => c.name === currentConceptName
        );

        if (currentIndex === -1) {
          throw new Error(`Current concept "${currentConceptName}" not found in course data`);
        }

        const hasMoreConcepts = currentIndex < courseData.concepts.length - 1;

        // If more concepts exist, go back to concept-learning for next concept
        // Otherwise, move to drawing-connections
        nextPhase = hasMoreConcepts ? 'concept-learning' : 'drawing-connections';
        break;
      }

      case 'drawing-connections':
        nextPhase = 'complete';
        break;

      default:
        throw new Error(`Cannot skip from phase: ${currentPhase}`);
    }

    // Mark current phase as complete based on phase type
    let updatedProgress = { ...progress } as any;

    switch (currentPhase) {
      case 'initialization':
      case 'background-knowledge':
        // Mark all background knowledge as mastered
        if (courseData.backgroundKnowledge) {
          const bgProgress: Record<string, any> = {};
          courseData.backgroundKnowledge.forEach((item: any) => {
            bgProgress[item.term] = {
              term: item.term,
              type: item.type,
              currentComprehension: 1.0, // 100% mastery
              attempts: [],
            };
          });
          updatedProgress.background_knowledge_progress = bgProgress;
        }
        break;

      case 'concept-learning': {
        // Mark only CURRENT concept's topics as mastered (not all concepts)
        // If transitioning to memorization, also initialize items for the current concept
        const currentConceptName = progress.current_concept;
        if (!currentConceptName) {
          throw new Error('No current concept set during concept-learning phase');
        }

        if (!courseData.concepts) {
          throw new Error('No concepts found in course data');
        }

        // Preserve existing concepts_progress, only update current concept
        const conceptsProgress = (updatedProgress.concepts_progress as Record<string, any>) || {};

        const currentConceptData = courseData.concepts.find((c: any) => c.name === currentConceptName);
        if (!currentConceptData) {
          throw new Error(`Current concept "${currentConceptName}" not found in course data`);
        }

        // Mark all topics for CURRENT concept as mastered
        const topicProgress: Record<string, any> = {};
        currentConceptData['high-level'].forEach((topic: string) => {
          topicProgress[topic] = {
            topicName: topic,
            currentComprehension: 1.0,
            attempts: [],
          };
        });

        // Initialize itemsProgress if transitioning to memorization
        let itemsProgress: Record<string, any> = {};
        if (nextPhase === 'memorization') {
          currentConceptData.memorize.items.forEach((item: string) => {
            itemsProgress[item] = {
              itemName: item,
              attempts: [],
              successCount: 0,
              easeFactor: 2.5,
              interval: 0,
              lastReviewPosition: -1,
              nextDuePosition: 0, // Ready to review immediately
            };
          });
        }

        // Update only the current concept
        conceptsProgress[currentConceptName] = {
          conceptName: currentConceptName,
          topicProgress,
          itemsProgress,
          specialQuestionsAsked: [],
          globalPositionCounter: 0,
        };

        updatedProgress.concepts_progress = conceptsProgress;
        break;
      }

      case 'memorization':
        // Mark all flashcard items as mastered
        if (courseData.concepts) {
          const conceptsProgress = updatedProgress.concepts_progress as Record<string, any> || {};
          courseData.concepts.forEach((concept: any) => {
            if (!conceptsProgress[concept.name]) {
              conceptsProgress[concept.name] = {
                conceptName: concept.name,
                topicProgress: {},
                itemsProgress: {},
                specialQuestionsAsked: [],
                globalPositionCounter: 0,
              };
            }
            const itemsProgress: Record<string, any> = {};
            concept.memorize.items.forEach((item: string) => {
              itemsProgress[item] = {
                itemName: item,
                attempts: [],
                successCount: 2, // Mastered
                easeFactor: 2.5,
                interval: 10,
                lastReviewPosition: 0,
                nextDuePosition: 999999,
              };
            });
            conceptsProgress[concept.name].itemsProgress = itemsProgress;
          });
          updatedProgress.concepts_progress = conceptsProgress;
        }
        break;

      case 'drawing-connections':
        // Phase already complete, just transition
        break;
    }

    // Update phase
    updatedProgress.current_phase = nextPhase;

    // Set current_concept when transitioning to concept-learning phase
    if (nextPhase === 'concept-learning') {
      // If coming from background-knowledge, start with first concept
      if (currentPhase === 'background-knowledge' || currentPhase === 'initialization') {
        const firstConcept = courseData.concepts?.[0];
        if (!firstConcept) {
          throw new Error('No concepts found in course data. Cannot transition to concept-learning phase.');
        }
        updatedProgress.current_concept = firstConcept.name;
      }
      // If coming from memorization, advance to next concept
      else if (currentPhase === 'memorization') {
        const currentConceptName = progress.current_concept;
        if (!currentConceptName) {
          throw new Error('No current concept set. Cannot advance to next concept.');
        }

        const currentIndex = courseData.concepts.findIndex(
          (c: any) => c.name === currentConceptName
        );

        if (currentIndex === -1) {
          throw new Error(`Current concept "${currentConceptName}" not found in course data.`);
        }

        const nextConcept = courseData.concepts[currentIndex + 1];
        if (!nextConcept) {
          throw new Error(`No more concepts after "${currentConceptName}". Should transition to drawing-connections.`);
        }

        updatedProgress.current_concept = nextConcept.name;
      }
    }

    // Clear session memory to reset conversation history for new phase
    // This prevents stale questions from previous phase from being served
    updatedProgress.session_memory = { messages: [] };

    // Save to database
    const { data: savedProgress, error: updateError } = await supabase
      .from('course_progress')
      .update({
        current_phase: nextPhase,
        current_concept: updatedProgress.current_concept,
        background_knowledge_progress: updatedProgress.background_knowledge_progress,
        concepts_progress: updatedProgress.concepts_progress,
        session_memory: updatedProgress.session_memory,
        last_accessed_at: new Date().toISOString(),
      })
      .eq('course_id', courseId)
      .eq('user_id', user.id)
      .select()
      .single();

    if (updateError) {
      throw new Error(`Failed to update progress: ${updateError.message}`);
    }

    return NextResponse.json({
      updatedProgress: savedProgress,
      message: `Successfully skipped ${currentPhase} phase`,
      // Signal frontend to fetch new question (session_memory is now empty)
      shouldRefetchQuestion: true,
    });
  } catch (error) {
    console.error('Skip phase error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
