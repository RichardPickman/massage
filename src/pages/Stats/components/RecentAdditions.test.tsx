import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LectureService from '../../../services/Lecture';
import QuizService from '../../../services/Quiz';
import { makeStore, renderWithProviders } from '../../../test/helpers';
import { RecentAdditions } from './RecentAdditions';

// The block answers "what is here at all", so it ignores the reader's last visit and
// shows the newest records across both kinds. The two rules that matter are the ones
// a missing date would break: an undated record is dropped, and five is the cap.

const lecture = (id: string, createdAt?: string) => ({
    _id: id,
    topic: `Wykład ${id}`,
    images: [],
    teacher: [],
    lesson: [],
    date: '11/24/2026',
    createdAt,
});

const quiz = (id: string, createdAt?: string) => ({
    _id: id,
    title: `Test ${id}`,
    questions: [],
    createdAt,
});

const answerWith = (lectures: unknown[], quizzes: unknown[]) => {
    vi.spyOn(LectureService, 'getLecturesPage').mockResolvedValue({
        message: 'ok',
        payload: {
            items: lectures,
            total: lectures.length,
            page: 1,
            limit: 5,
            pages: 1,
        },
    } as never);
    vi.spyOn(QuizService, 'getQuizzesPage').mockResolvedValue({
        message: 'ok',
        payload: {
            items: quizzes,
            total: quizzes.length,
            page: 1,
            limit: 5,
            pages: 1,
        },
    } as never);
};

describe('RecentAdditions', () => {
    it('mixes lectures and quizzes and shows the newest first', async () => {
        answerWith(
            [lecture('a', '2026-11-20T10:00:00.000Z')],
            [quiz('b', '2026-11-25T10:00:00.000Z')]
        );

        renderWithProviders(<RecentAdditions />, { store: makeStore() });

        await waitFor(() => {
            expect(screen.getByText('Test b')).toBeInTheDocument();
        });

        const titles = screen
            .getAllByRole('link')
            .map((link) => link.textContent);
        expect(titles).toEqual(['Test b', 'Wykład a']);
    });

    it('drops records without a date instead of putting them first', async () => {
        // Everything created before quizzes gained timestamps has no date; showing
        // it at the top would read as "the newest thing", which is a lie.
        answerWith(
            [lecture('a', '2026-11-20T10:00:00.000Z'), lecture('old')],
            [quiz('b')]
        );

        renderWithProviders(<RecentAdditions />, { store: makeStore() });

        await waitFor(() => {
            expect(screen.getByText('Wykład a')).toBeInTheDocument();
        });

        expect(screen.queryByText('Wykład old')).not.toBeInTheDocument();
        expect(screen.queryByText('Test b')).not.toBeInTheDocument();
    });

    it('shows the kind next to each row', async () => {
        answerWith([lecture('a', '2026-11-20T10:00:00.000Z')], []);

        renderWithProviders(<RecentAdditions />, { store: makeStore() });

        await waitFor(() => {
            expect(screen.getByText('Lecture')).toBeInTheDocument();
        });
    });

    it('renders nothing when there is nothing to show', async () => {
        answerWith([], []);

        const { container } = renderWithProviders(<RecentAdditions />, {
            store: makeStore(),
        });

        await waitFor(() => {
            expect(container.querySelector('section')).toBeNull();
        });
    });

    it('does not turn a failed fetch into an error screen', async () => {
        vi.spyOn(LectureService, 'getLecturesPage').mockRejectedValue(
            new Error('boom')
        );
        vi.spyOn(QuizService, 'getQuizzesPage').mockRejectedValue(
            new Error('boom')
        );

        const { container } = renderWithProviders(<RecentAdditions />, {
            store: makeStore(),
        });

        await waitFor(() => {
            expect(container.querySelector('section')).toBeNull();
        });
    });
});
