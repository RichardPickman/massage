import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import LectureService from '../../../services/Lecture';
import QuizService from '../../../services/Quiz';
import type { QuizSummary } from '../../../services/models';

interface RecentItem {
    id: string;
    title: string;
    kind: 'lecture' | 'quiz';
    createdAt: string;
}

const LIMIT = 5;

// "What is here at all", as opposed to the badge's "what is new to me": this block
// ignores the reader's last visit and simply shows the newest things on the site.
//
// Both lists are asked for their first page and merged by date, because neither
// endpoint sorts by creation across kinds. Undated records - everything that
// predates timestamps on quizzes - are dropped rather than placed at the top,
// where a missing date would read as "the newest".
export const RecentAdditions = () => {
    const { t, i18n } = useTranslation();
    const [items, setItems] = useState<RecentItem[] | null>(null);

    useEffect(() => {
        let cancelled = false;

        const run = async () => {
            try {
                const [lectures, quizzes] = await Promise.all([
                    LectureService.getLecturesPage(1, LIMIT),
                    QuizService.getQuizzesPage(1, LIMIT),
                ]);

                if (cancelled) {
                    return;
                }

                const merged: RecentItem[] = [
                    ...(lectures.payload.items ?? []).map((lecture) => ({
                        id: lecture._id,
                        title: lecture.topic,
                        kind: 'lecture' as const,
                        createdAt: lecture.createdAt ?? '',
                    })),
                    ...(quizzes.payload.items ?? []).map(
                        (quiz: QuizSummary) => ({
                            id: quiz._id,
                            title: quiz.title,
                            kind: 'quiz' as const,
                            createdAt: quiz.createdAt ?? '',
                        })
                    ),
                ]
                    .filter((item) => item.createdAt)
                    .sort((left, right) =>
                        right.createdAt.localeCompare(left.createdAt)
                    )
                    .slice(0, LIMIT);

                setItems(merged);
            } catch {
                // The home page is useful without this block; a failed fetch must
                // not turn it into an error screen.
                if (!cancelled) {
                    setItems([]);
                }
            }
        };

        run();

        return () => {
            cancelled = true;
        };
    }, []);

    // Nothing to show and nothing to say: an empty framed block reads as a bug.
    if (!items || items.length === 0) {
        return null;
    }

    const formatDate = (value: string) =>
        new Intl.DateTimeFormat(i18n.language === 'pl' ? 'pl-PL' : 'en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        }).format(new Date(value));

    return (
        <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
                <h2 className="font-heading text-lg font-semibold">
                    {t('home.recent.title')}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t('home.recent.description')}
                </p>
            </div>
            <ul className="flex flex-col divide-y rounded-lg border">
                {items.map((item) => (
                    <li
                        key={`${item.kind}-${item.id}`}
                        className="flex items-center justify-between gap-3 p-3 md:p-4"
                    >
                        <Link
                            to={
                                item.kind === 'lecture'
                                    ? `/lectures/${item.id}`
                                    : `/quiz/${item.id}`
                            }
                            className="min-w-0 truncate font-medium underline-offset-4 hover:underline"
                        >
                            {item.title}
                        </Link>
                        <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                            <span>{t(`home.recent.${item.kind}`)}</span>
                            <span aria-hidden="true">·</span>
                            <time
                                dateTime={item.createdAt}
                                className="tabular-nums"
                            >
                                {formatDate(item.createdAt)}
                            </time>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
};
