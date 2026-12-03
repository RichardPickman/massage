import { describe, expect, it } from 'vitest';
import {
    fromSavedQuestion,
    MAX_ANSWERS,
    nextCorrectAnswers,
    prepareQuestion,
    questionProblems,
    thresholdProblem,
    type ConstructorQuestion,
} from './helpers';

const makeQuestion = (
    overrides: Partial<ConstructorQuestion> = {}
): ConstructorQuestion => ({
    id: 'q1',
    question: 'Which muscle closes the jaw?',
    img: null,
    answers: [
        { id: 'a', text: 'Masseter' },
        { id: 'b', text: 'Orbicularis oris' },
    ],
    correctAnswers: ['a'],
    type: 'single',
    isPreview: false,
    ...overrides,
});

describe('questionProblems', () => {
    it('accepts a complete question', () => {
        expect(questionProblems(makeQuestion())).toEqual([]);
    });

    it('asks for the question text', () => {
        const problems = questionProblems(makeQuestion({ question: '   ' }));

        expect(problems).toContain('text');
    });

    it('requires two filled answers', () => {
        const problems = questionProblems(
            makeQuestion({
                answers: [
                    { id: 'a', text: 'Masseter' },
                    { id: 'b', text: '   ' },
                ],
            })
        );

        expect(problems).toContain('minAnswers');
    });

    it('requires a correct answer', () => {
        const problems = questionProblems(makeQuestion({ correctAnswers: [] }));

        expect(problems).toContain('minCorrect');
    });

    it('does not count a correct answer pointing at a dropped row', () => {
        const problems = questionProblems(
            makeQuestion({ correctAnswers: ['ghost'] })
        );

        expect(problems).toContain('minCorrect');
    });

    it('rejects more answers than the limit', () => {
        const answers = Array.from({ length: MAX_ANSWERS + 1 }, (_, index) => ({
            id: `a${index}`,
            text: `Answer ${index}`,
        }));

        const problems = questionProblems(
            makeQuestion({ answers, correctAnswers: ['a0'] })
        );

        expect(problems).toContain('maxAnswers');
    });

    it('reports every problem at once, not just the first', () => {
        const problems = questionProblems(
            makeQuestion({ question: '', correctAnswers: [] })
        );

        expect(problems.length).toBeGreaterThan(1);
    });
});

describe('thresholdProblem', () => {
    it('accepts the whole range', () => {
        expect(thresholdProblem('0')).toBeNull();
        expect(thresholdProblem('50')).toBeNull();
        expect(thresholdProblem('100')).toBeNull();
    });

    it('rejects an empty or non-numeric value', () => {
        expect(thresholdProblem('')).toBe('number');
        expect(thresholdProblem('abc')).toBe('number');
    });

    it('rejects fractions', () => {
        expect(thresholdProblem('50.5')).toBe('whole');
    });

    it('rejects out-of-range values instead of clamping', () => {
        expect(thresholdProblem('-1')).toBe('range');
        expect(thresholdProblem('101')).toBe('range');
    });
});

describe('prepareQuestion', () => {
    it('carries the question type to the server', () => {
        const form = prepareQuestion(
            makeQuestion({ type: 'multiple', correctAnswers: ['a', 'b'] })
        );

        expect(form.get('type')).toBe('multiple');
    });

    it('keeps one correct answer when the question is single choice', () => {
        const form = prepareQuestion(
            makeQuestion({ type: 'single', correctAnswers: ['a', 'b'] })
        );

        expect(form.getAll('correctAnswers')).toEqual(['a']);
    });

    it('keeps every correct answer for a multiple-choice question', () => {
        const form = prepareQuestion(
            makeQuestion({ type: 'multiple', correctAnswers: ['a', 'b'] })
        );

        expect(form.getAll('correctAnswers')).toEqual(['a', 'b']);
    });
});

describe('fromSavedQuestion', () => {
    it('keeps the database id, so saving updates the question instead of copying it', () => {
        const question = fromSavedQuestion({
            _id: 'saved-1',
            question: 'Co to za sprzęt?',
            answers: [{ id: 'a1', text: 'Kauter' }],
            correctAnswers: ['a1'],
            img: null,
        });

        expect(question.serverId).toBe('saved-1');
        expect(question.correctAnswers).toEqual(['a1']);
        expect(question.type).toBe('single');
    });

    it('treats a stored multiple-choice question as multiple', () => {
        const question = fromSavedQuestion({
            _id: 'saved-2',
            question: 'Zalecenia po ekstrakcji',
            answers: [
                { id: 'a', text: 'Nie palić' },
                { id: 'b', text: 'Unikać wysiłku' },
            ],
            correctAnswers: ['a', 'b'],
            img: null,
            type: 'multiple',
        });

        expect(question.type).toBe('multiple');
    });
});

describe('nextCorrectAnswers', () => {
    // The bug the author hit: clicking a different key on a single-choice question
    // left both marked, and the save kept the first — the change looked applied.
    it('replaces the key on a single-choice question', () => {
        expect(nextCorrectAnswers('single', ['a'], 'b', 10)).toEqual(['b']);
    });

    it('clears the key when the marked one is clicked again', () => {
        expect(nextCorrectAnswers('single', ['a'], 'a', 10)).toEqual([]);
    });

    it('adds a second key on a multiple-choice question', () => {
        expect(nextCorrectAnswers('multiple', ['a'], 'b', 10)).toEqual([
            'a',
            'b',
        ]);
    });

    it('removes a key that is clicked again', () => {
        expect(nextCorrectAnswers('multiple', ['a', 'b'], 'a', 10)).toEqual([
            'b',
        ]);
    });

    it('refuses to go past the limit', () => {
        expect(nextCorrectAnswers('multiple', ['a', 'b'], 'c', 2)).toEqual([
            'a',
            'b',
        ]);
    });
});
