import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import QuizService from '../../../services/Quiz';
import { fetchLogin } from '../../../store/reducers/auth/fetch';
import { fetchOverallStats } from '../../../store/reducers/stats/fetch';
import type { OverallStats } from '../../../services/types';
import {
    makeStore,
    renderWithProviders,
    signIn,
    testUser,
} from '../../../test/helpers';
import { QuizCard } from './Card';

const quiz = {
    _id: 'quiz-1',
    title: 'Anatomy',
    questions: ['q1', 'q2'],
};

describe('QuizCard deletion', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('keeps the card and shows the error when removal fails', async () => {
        const store = makeStore();

        signIn(store);

        vi.spyOn(QuizService, 'removeQuiz').mockRejectedValue(
            new Error('Delete failed')
        );

        renderWithProviders(<QuizCard quiz={quiz} />, { store });

        await userEvent.click(
            screen.getByRole('button', { name: 'Remove Anatomy' })
        );
        await userEvent.click(screen.getByRole('button', { name: 'Remove' }));

        expect(
            await screen.findByText('Quiz was not removed')
        ).toBeInTheDocument();
        expect(screen.getByText('Delete failed')).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: 'Anatomy' })
        ).toBeInTheDocument();
    });

    it('hides removal for a quiz authored by someone else', () => {
        const store = makeStore();
        store.dispatch(
            fetchLogin.fulfilled(
                {
                    token: 'test-token',
                    user: { ...testUser, id: 'user-2', role: 'user' },
                },
                'test-request',
                { email: testUser.email, password: 'test-password' }
            )
        );

        renderWithProviders(<QuizCard quiz={{ ...quiz, author: 'user-1' }} />, {
            store,
        });

        expect(
            screen.queryByRole('button', { name: 'Remove Anatomy' })
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: 'Anatomy' })
        ).toBeInTheDocument();
    });
});

// The card shows what the reader did on this quiz, taken from the record the page
// already loads. Noughts are never shown: a quiz nobody has taken says so in words,
// because "0%" reads as a failure rather than as "not started".
describe('QuizCard statistics', () => {
    const withStats = (quizzes: OverallStats['quizzes']) => {
        const store = makeStore();

        signIn(store);
        store.dispatch(
            fetchOverallStats.fulfilled(
                { count: 1, best: 80, average: 80, last: 80, quizzes },
                'test-request'
            ) as never
        );

        return store;
    };

    const entry = (extra: Record<string, unknown> = {}) => ({
        quizId: 'quiz-1',
        title: 'Anatomy',
        count: 2,
        best: 90,
        average: 75,
        last: 60,
        history: [
            {
                percent: 60,
                createdAt: '2026-12-01T10:00:00.000Z',
                passed: false,
            },
            {
                percent: 90,
                createdAt: '2026-11-01T10:00:00.000Z',
                passed: true,
            },
        ],
        ...extra,
    });

    it('shows the average, the last result and the number of attempts', () => {
        const store = withStats([entry()]);

        renderWithProviders(<QuizCard quiz={quiz} />, { store });

        expect(
            screen.getByText('average 75% · last 60% · 2 attempts')
        ).toBeInTheDocument();
    });

    it('says the quiz was never tried instead of showing zeroes', () => {
        const store = withStats([]);

        renderWithProviders(<QuizCard quiz={quiz} />, { store });

        expect(screen.getByText('not tried yet')).toBeInTheDocument();
        expect(screen.queryByText(/0%/)).not.toBeInTheDocument();
    });

    // Grouped, not spread: as two separate items of a justify-between row the
    // pencil drifted into the middle of a card with a short title.
    it('keeps both actions in one row', () => {
        const store = withStats([]);

        renderWithProviders(<QuizCard quiz={quiz} />, { store });

        // The edit control is an anchor styled as a button, so it is found by its
        // label rather than by a link role.
        const edit = screen.getByLabelText('Edit test');
        const remove = screen.getByRole('button', { name: 'Remove Anatomy' });

        // One container holds both controls; before the fix they were separate
        // items of a justify-between row and drifted apart on short titles.
        expect(edit.parentElement).toContainElement(remove);
    });
});

// The dot is the only coloured element: green when the last attempt was passed,
// amber when it was not, grey when the attempt carries no verdict at all (results
// scored before thresholds existed).
describe('QuizCard verdict dot', () => {
    const dotFor = (passed: boolean | null) => {
        const store = makeStore();

        signIn(store);
        store.dispatch(
            fetchOverallStats.fulfilled(
                {
                    count: 1,
                    best: 80,
                    average: 80,
                    last: 80,
                    quizzes: [
                        {
                            quizId: 'quiz-1',
                            title: 'Anatomy',
                            count: 1,
                            best: 80,
                            average: 80,
                            last: 80,
                            history: [
                                {
                                    percent: 80,
                                    createdAt: '2026-12-01T10:00:00.000Z',
                                    passed,
                                },
                            ],
                        },
                    ],
                },
                'test-request'
            ) as never
        );

        const { container } = renderWithProviders(<QuizCard quiz={quiz} />, {
            store,
        });

        return container.querySelector('[aria-hidden]');
    };

    it('is green after a passed attempt', () => {
        expect(dotFor(true)?.className).toContain('bg-emerald-500');
    });

    it('is amber after a failed attempt', () => {
        expect(dotFor(false)?.className).toContain('bg-amber-500');
    });

    it('is neutral when the attempt has no verdict', () => {
        expect(dotFor(null)?.className).toContain('bg-muted-foreground');
    });
});
