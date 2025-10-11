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
  nextPhase: z.string(),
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
    const { currentPhase, nextPhase } = SkipPhaseRequestSchema.parse(body);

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

      case 'concept-learning':
        // Mark all topics as mastered for all concepts
        if (courseData.concepts) {
          const conceptsProgress: Record<string, any> = {};
          courseData.concepts.forEach((concept: any) => {
            const topicProgress: Record<string, any> = {};
            concept['high-level'].forEach((topic: string) => {
              topicProgress[topic] = {
                topicName: topic,
                currentComprehension: 1.0,
                attempts: [],
              };
            });
            conceptsProgress[concept.name] = {
              conceptName: concept.name,
              topicProgress,
              itemsProgress: {},
              specialQuestionsAsked: [],
              globalPositionCounter: 0,
            };
          });
          updatedProgress.concepts_progress = conceptsProgress;
        }
        break;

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

    // Save to database
    const { data: savedProgress, error: updateError } = await supabase
      .from('course_progress')
      .update({
        current_phase: nextPhase,
        background_knowledge_progress: updatedProgress.background_knowledge_progress,
        concepts_progress: updatedProgress.concepts_progress,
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
    });
  } catch (error) {
    console.error('Skip phase error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
