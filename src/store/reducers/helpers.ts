import type { SubmittedAnswer } from '../../services/types';
import type { QuizState } from './quiz';

export interface AnswerHistory {
    id: string;
    currentAnswers: string[];
}

// The payload the server grades: every question, with whatever was selected.
export const buildAnswers = (state: QuizState): SubmittedAnswer[] =>
    state.questions.map((question) => {
        const entry = state.history.find((snap) => snap.id === question._id);

        return {
            questionId: question._id,
            selected: entry ? entry.currentAnswers : [],
        };
    });

// Entries are keyed by question id, never by position. The two used to disagree:
// going forward appended the *next* question's entry, so after one skipped question
// the array index no longer matched the question, and an answer saved at index 2 was
// read back from index 0 — the submission went out empty and the student saw 0 of N
// while having answered correctly.
export const saveToHistory = (
    state: QuizState,
    currentAnswers: string[],
    index: number
): AnswerHistory[] => {
    const question = state.questions[index];

    if (!question) {
        return state.history;
    }

    const position = state.history.findIndex(
        (snap) => snap.id === question._id
    );
    const saveHistoryCopy = [...state.history];

    if (position === -1) {
        return [...saveHistoryCopy, { id: question._id, currentAnswers }];
    }

    saveHistoryCopy[position] = { id: question._id, currentAnswers };

    return saveHistoryCopy;
};

// What the student picked for a question, however far they moved around: by id, so a
// skipped question cannot shift the answer of another one.
export const answersFor = (state: QuizState, questionId: string): string[] => {
    const entry = state.history.find((snap) => snap.id === questionId);

    return entry ? entry.currentAnswers : [];
};
