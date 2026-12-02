import { CaretDownIcon, CaretUpIcon } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Question as QuestionModel } from '../../services/models';
import type { QuestionResult } from '../../services/types';
import { useAppDispatch, useAppSelector } from '../../store';
import { buildAnswers } from '../../store/reducers/helpers';
import {
    fetchQuizStats,
    restart,
    submitAttempt,
} from '../../store/reducers/quiz';
import { Question } from '../Question';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { PageHeader } from '../PageHeader';
import { Skeleton } from '../ui/skeleton';

interface ReviewItem {
    id: string;
    currentAnswers: string[];
    questionText?: string;
    answers?: { id: string; text: string }[];
    correctAnswers?: string[];
    correct?: boolean;
}

interface ResultProps {
    quizId: string;
}

export const Result = ({ quizId }: ResultProps) => {
    const { t } = useTranslation();
    const quiz = useAppSelector((state) => state.quiz);
    const { isAuth, isRestoringSession } = useAppSelector(
        (state) => state.auth
    );
    const dispatch = useAppDispatch();

    const [showWrong, setShowWrong] = useState(false);
    const [showUnanswered, setShowUnanswered] = useState(false);
    const [showResults, setShowResults] = useState(false);

    const { submission, stats, isFetchingStats, statsError } = quiz;

    // Refetched once the submission lands, so the attempt just made counts.
    // Signed-out visitors are never asked: there is nothing to summarise.
    useEffect(() => {
        if (!submission || !isAuth) {
            return;
        }

        dispatch(fetchQuizStats(quizId));
    }, [dispatch, quizId, submission, isAuth]);

    const handleStatsRetry = () => {
        dispatch(fetchQuizStats(quizId));
    };

    // The first render after the submission happens before the effect can
    // dispatch, so that gap reads as loading rather than as missing stats.
    const isStatsLoading =
        isRestoringSession ||
        isFetchingStats ||
        (isAuth && !stats && !statsError);

    const resultFor = (questionId: string): QuestionResult | undefined =>
        submission?.results.find((result) => result.questionId === questionId);

    const renderQuestion = (item: ReviewItem) => {
        const snapshot = resultFor(item.id);
        const liveQuestion = quiz.questions.find(
            (question) => question._id === item.id
        );

        // Snapshot first: an edit made after the attempt must not rewrite the
        // review, and a deleted question leaves the snapshot as the only record
        // of what was asked.
        const snapshotText = item.questionText || snapshot?.questionText || '';
        const snapshotAnswers = item.answers?.length
            ? item.answers
            : snapshot?.answers ?? [];

        let currentQuestion: QuestionModel | null = null;

        if (liveQuestion) {
            const answers = snapshotAnswers.length
                ? snapshotAnswers
                : liveQuestion.answers;

            currentQuestion = {
                ...liveQuestion,
                question: snapshotText || liveQuestion.question,
                answers,
            };
        } else if (snapshotText) {
            currentQuestion = {
                _id: item.id,
                question: snapshotText,
                answers: snapshotAnswers,
                correctAnswers: snapshot?.correctAnswers ?? [],
                img: null,
            };
        }

        if (!currentQuestion) {
            return null;
        }

        const correctAnswers =
            item.correctAnswers ??
            snapshot?.correctAnswers ??
            currentQuestion.correctAnswers ??
            [];

        // Which picks were wrong is visible as rows without a tick, but a student
        // reading "incorrect" needs the sentence, not the puzzle.
        const extraPicked = item.currentAnswers.filter(
            (answerId) => !correctAnswers.includes(answerId)
        );

        return (
            <div key={item.id} className="flex flex-col">
                {/* `justify-center` is right for one question on a full screen and
                    wrong for twelve in a list: each block would be vertically centred
                    in its own height and the gaps would look like the empty space the
                    review was reported to have. */}
                <Question
                    align="start"
                    currentQuestion={currentQuestion}
                    currentState={{
                        correctAnswers,
                        currentAnswers: item.currentAnswers,
                        isFinished: true,
                        showAnswers: false,
                    }}
                    onSelect={() => {}}
                />
                {extraPicked.length > 0 ? (
                    <p className="mt-2 text-xs text-destructive">
                        {t('quiz.extraPicked')}:{' '}
                        {extraPicked
                            .map(
                                (answerId) =>
                                    currentQuestion.answers.find(
                                        (answer) => answer.id === answerId
                                    )?.text ?? answerId
                            )
                            .join(', ')}
                    </p>
                ) : null}
            </div>
        );
    };

    // The attempt is the source of truth for the review: quiz.history only
    // exists while the tab stays open, and the server snapshot survives edits,
    // deletions and reloads.
    const attemptAnswers = submission?.attempt.answers ?? [];

    const reviewItems: ReviewItem[] = attemptAnswers.length
        ? attemptAnswers.map((answer) => ({
              id: String(answer.question),
              currentAnswers: Array.isArray(answer.selected)
                  ? answer.selected
                  : [],
              questionText: answer.questionText,
              answers: answer.answers,
              correct: answer.correct,
          }))
        : quiz.history.map((snap) => ({
              id: snap.id,
              currentAnswers: snap.currentAnswers,
          }));

    const wrongAnswers = reviewItems.filter((item) => {
        const result = resultFor(item.id);
        const isWrong =
            typeof item.correct === 'boolean'
                ? !item.correct
                : Boolean(result && !result.correct);

        return isWrong && item.currentAnswers.length > 0;
    });

    const unanswered = reviewItems.filter(
        (item) => item.currentAnswers.length === 0
    );

    let visibleHistory = reviewItems;

    if (showWrong) {
        visibleHistory = wrongAnswers;
    } else if (showUnanswered) {
        visibleHistory = unanswered;
    }

    const handleShowWrong = () => {
        setShowWrong(!showWrong);
        setShowUnanswered(false);
    };

    const handleShowUnanswered = () => {
        setShowUnanswered(!showUnanswered);
        setShowWrong(false);
    };

    const handleRetry = () => {
        dispatch(submitAttempt({ quizId, answers: buildAnswers(quiz) }));
    };

    // The score is the server's answer, so there is nothing to render until it
    // arrives - and a failed request must be retryable, not a silent zero.
    if (!submission) {
        return (
            <Card className="mx-auto w-full max-w-3xl">
                <CardContent className="flex flex-col items-center gap-4 py-6">
                    {quiz.submitError ? (
                        <>
                            <p className="text-destructive">
                                {quiz.submitError}
                            </p>
                            <Button variant="outline" onClick={handleRetry}>
                                {t('result.tryAgain')}
                            </Button>
                        </>
                    ) : (
                        <p className="text-muted-foreground">
                            {t('result.checking')}
                        </p>
                    )}
                </CardContent>
            </Card>
        );
    }

    return (
        // `flex-1` made the review fill the shell's scroll area, so the page owned a
        // second, longer scrollbar beside the column: the column scrolled 1849px of
        // content inside an 835px window, and a full-page capture of the document came
        // back as one screen with the rest blank. The review is a column, not a stage.
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
            <PageHeader
                back={{ to: '/quiz', label: t('quizzes.backAll') }}
                kicker={t('result.kicker')}
                title={quiz.title || 'Result'}
                description={t('result.score', {
                    correct: submission.correctCount,
                    total: submission.questionCount,
                    percent: submission.percent,
                })}
                meta={
                    submission.threshold === null ||
                    submission.threshold === undefined ? (
                        <p className="text-sm text-muted-foreground">
                            {t('result.noPassMark')}
                        </p>
                    ) : (
                        <div className="flex flex-col items-end gap-1">
                            <span
                                className={
                                    submission.passed
                                        ? 'rounded-full bg-emerald-100 px-3 py-0.5 text-sm font-medium text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100'
                                        : 'rounded-full bg-destructive/10 px-3 py-0.5 text-sm font-medium text-destructive'
                                }
                            >
                                {submission.passed
                                    ? t('result.passed')
                                    : t('result.notPassed')}
                            </span>
                            <p className="text-xs text-muted-foreground">
                                {t('result.passMark', {
                                    threshold: submission.threshold,
                                })}
                            </p>
                        </div>
                    )
                }
            />

            {!isAuth && !isRestoringSession ? (
                <Alert className="w-full max-w-md">
                    <div className="flex flex-col gap-2">
                        <AlertTitle>{t('result.statsBehindSignIn')}</AlertTitle>
                        <AlertDescription>
                            {t('result.statsBehindSignInBody')}
                        </AlertDescription>
                        <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="self-start"
                        >
                            <Link to="/auth/login">{t('result.signIn')}</Link>
                        </Button>
                    </div>
                </Alert>
            ) : isStatsLoading ? (
                <div
                    role="status"
                    className="flex w-full max-w-md flex-col items-center gap-2 py-1"
                >
                    <Skeleton className="h-4 w-64" />
                    <span className="sr-only">{t('result.statsLoading')}</span>
                </div>
            ) : statsError ? (
                <Alert variant="destructive" className="w-full max-w-md">
                    <div className="flex flex-col gap-2">
                        <AlertTitle>{t('result.statsFailed')}</AlertTitle>
                        <AlertDescription className="text-destructive">
                            {statsError}
                        </AlertDescription>
                        <Button
                            size="sm"
                            variant="outline"
                            className="self-start"
                            onClick={handleStatsRetry}
                        >
                            {t('result.tryAgain')}
                        </Button>
                    </div>
                </Alert>
            ) : stats ? (
                <p className="text-sm text-muted-foreground">
                    {t('result.attempt', {
                        count: stats.count,
                        best: stats.best,
                        average: stats.average,
                    })}
                </p>
            ) : null}

            {/* One action row, right aligned: the toggle sits with the button it
                belongs to instead of alone on the left edge. */}
            <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                    variant="outline"
                    onClick={() => setShowResults(!showResults)}
                >
                    {showResults ? t('result.fold') : t('result.unfold')}
                    {showResults ? <CaretUpIcon /> : <CaretDownIcon />}
                </Button>
                <Button
                    onClick={() =>
                        dispatch(
                            restart({
                                questions: quiz.questions,
                                title: quiz.title,
                            })
                        )
                    }
                >
                    {t('result.restart')}
                </Button>
            </div>

            {showResults ? (
                <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap gap-2">
                        <Button
                            variant={showWrong ? 'default' : 'outline'}
                            onClick={handleShowWrong}
                        >
                            {t('result.showWrong')}
                        </Button>
                        <Button
                            variant={showUnanswered ? 'default' : 'outline'}
                            onClick={handleShowUnanswered}
                        >
                            {t('result.showUnanswered')}
                        </Button>
                    </div>
                    <div className="flex flex-col gap-6">
                        {visibleHistory.length === 0 ? (
                            <p className="text-muted-foreground">
                                {t('result.nothingToShow')}
                            </p>
                        ) : (
                            visibleHistory.map(renderQuestion)
                        )}
                    </div>
                </div>
            ) : null}
        </div>
    );
};
