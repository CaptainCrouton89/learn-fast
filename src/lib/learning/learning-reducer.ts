/**
 * Learning State Machine Reducer
 * Manages state transitions for interactive learning
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-UX-2
 */

import { LearningState, LearningAction } from './types';

/**
 * Reducer for learning state machine
 */
export function learningReducer(
  state: LearningState,
  action: LearningAction
): LearningState {
  switch (action.type) {
    case 'LOAD_QUESTION':
      return { status: 'question', data: action.question };

    case 'SUBMIT_ANSWER':
      return { status: 'evaluating', userAnswer: action.answer };

    case 'SHOW_FEEDBACK':
      return { status: 'feedback', evaluation: action.evaluation };

    case 'CONTINUE':
      return { status: 'loading' };

    case 'SKIP_QUESTION':
      // TODO: Handle skip logic
      return { status: 'loading' };

    case 'SKIP_CONCEPT':
      // TODO: Handle concept skip logic
      return { status: 'loading' };

    case 'I_DONT_KNOW':
      // TODO: Show explanation with comprehension = 0
      return state;

    case 'SHOW_HINT':
      if (state.status === 'question') {
        return { ...state, hint: action.hint };
      }
      return state;

    case 'CONCEPT_COMPLETE':
      return { status: 'concept-complete', stats: action.stats };

    case 'PHASE_TRANSITION':
      return {
        status: 'phase-transition',
        from: action.from,
        to: action.to,
        reason: action.reason,
      };

    case 'ERROR':
      return { status: 'error', error: action.error };

    default:
      return state;
  }
}

/**
 * Initial state for learning reducer
 */
export const initialLearningState: LearningState = {
  status: 'loading',
};
