import { useEffect, useLayoutEffect, useRef } from 'react';
import {
    Link,
    redirect,
    useLoaderData,
    useRevalidator,
    type LoaderFunctionArgs,
} from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { isUnauthorised } from '../../services/errors';
import { useTranslation } from 'react-i18next';
import { Paginator } from '../../components/Paginator';
import { Button } from '../../components/ui/button';
import QuizService from '../../services/Quiz';
import { useMarkSeen } from '../../hooks/useMarkSeen';
import type { QuizSummary } from '../../services/models';
import type { Page } from '../../services/types';
import { useAppDispatch, useAppSelector } from '../../store';
import { setQuizzes } from '../../store/reducers/quizzes';
import { fetchOverallStats } from '../../store/reducers/stats/fetch';
import { fetchStatuses } from '../../utils/consts';
import { pageSearch, readPage } from '../../utils/pagination';
import { QuizCard } from './components/Card';

// Twelve fills four rows of the three-column grid; the lectures table carries
// its own size, so this constant stays local to the listing that uses it.
const pageSize = 12;

export const Quizzes = () => {
    const { t } = useTranslation();
    const envelope = useLoaderData() as Page<QuizSummary>;
    const quizzes = useAppSelector((state) => state.quizzes.quizzes);
    const revision = useAppSelector((state) => state.quizzes.revision);
    const { isAuth } = useAppSelector((state) => state.auth);
    const dispatch = useAppDispatch();
    const revalidator = useRevalidator();

    const lastRevision = useRef(revision);

    useLayoutEffect(() => {
        dispatch(setQuizzes(envelope));
    }, [dispatch, envelope]);

    // Either list marks the visit: the reader has seen what is new, whichever page
    // they opened.
    useMarkSeen();

    // One request for the whole page: every card reads its own entry out of
    // `state.stats`. Asking per card would send twelve requests to show twelve
    // lines, and the numbers would trickle in one by one.
    const statsStatus = useAppSelector((state) => state.stats.status);

    // Guarded by the request status, not by the data: while the first request is
    // in flight the status is already `pending`, so a second mount (StrictMode, a
    // revalidation) does not send the same request again.
    useEffect(() => {
        if (!isAuth || statsStatus !== fetchStatuses.IDLE) {
            return;
        }

        dispatch(fetchOverallStats());
    }, [dispatch, isAuth, statsStatus]);

    // A removal drops the card locally for instant feedback; this reload is what
    // brings total and pages back in line with the server, and the loader's
    // clamp is what turns "the last card is gone" into the page before.
    useEffect(() => {
        if (lastRevision.current === revision) {
            return;
        }

        lastRevision.current = revision;
        revalidator.revalidate();
    }, [revalidator, revision]);

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t('quizzes.title')}
                description={t('quizzes.description')}
                meta={
                    isAuth ? (
                        <Button asChild size="sm">
                            <Link to="constructor">{t('quizzes.add')}</Link>
                        </Button>
                    ) : undefined
                }
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {quizzes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        {t('quizzes.empty')}
                    </p>
                ) : (
                    quizzes.map((quiz) => (
                        <QuizCard key={quiz._id} quiz={quiz} />
                    ))
                )}
            </div>
            <Paginator page={envelope.page} pages={envelope.pages} />
        </div>
    );
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
    const url = new URL(request.url);
    const requested = readPage(url.searchParams);

    let payload;

    try {
        ({ payload } = await QuizService.getQuizzesPage(requested, pageSize));
    } catch (error) {
        if (isUnauthorised(error)) {
            return redirect('/auth/login');
        }

        throw error;
    }

    // A stale link, or a page whose last card was just removed, comes back
    // clamped to the last page. Moving the address bar there is what keeps cards
    // on screen instead of emptying the grid.
    if (payload.page !== requested) {
        const search = pageSearch(url.searchParams, payload.page);

        return redirect(search ? `${url.pathname}?${search}` : url.pathname);
    }

    return payload;
};
