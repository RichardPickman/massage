import { CircleNotchIcon, PencilIcon, TrashIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NewBadge } from '../../../components/NewBadge';
import { Link } from 'react-router-dom';
import {
    Alert,
    AlertDescription,
    AlertTitle,
} from '../../../components/ui/alert';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '../../../components/ui/dialog';
import type { QuizSummary } from '../../../services/models';
import type { QuizStats } from '../../../services/types';
import { useAppDispatch, useAppSelector } from '../../../store';
import { fetchRemove } from '../../../store/reducers/quizzes/fetch';

interface QuizCardProps {
    quiz: QuizSummary;
    // This reader's record on this quiz, handed down by the page's loader. Absent
    // when the statistics request failed - the card then says the test was never
    // tried, which is the honest fallback, and the list still opens.
    stats?: QuizStats | null;
}

export const QuizCard = ({ quiz, stats = null }: QuizCardProps) => {
    const { t } = useTranslation();
    const { isAuth, user } = useAppSelector((state) => state.auth);
    const dispatch = useAppDispatch();

    const mine = stats;
    const lastPassed = mine?.history[0]?.passed ?? null;

    const [isConfirming, setIsConfirming] = useState(false);
    const [isRemoving, setIsRemoving] = useState(false);
    const [removeError, setRemoveError] = useState<string | null>(null);

    const questionCount = quiz.questions ? quiz.questions.length : 0;

    // The server only lets the author (or an admin) delete, so the control is
    // hidden for everyone else instead of offering an action that ends in 403.
    const canRemove =
        isAuth &&
        (user?.role === 'admin' || String(quiz.author ?? '') === user?.id);
    // Same rule as deleting, and the same reason to hide it: the edit endpoint
    // answers 403 for everyone else.
    const canEdit = canRemove;

    // The request cannot be cancelled, so the dialog stays put until it settles.
    const handleConfirmOpenChange = (open: boolean) => {
        if (!isRemoving) {
            setIsConfirming(open);
        }
    };

    const handleDelete = async () => {
        setIsRemoving(true);
        setRemoveError(null);

        const result = await dispatch(fetchRemove(quiz._id));

        setIsRemoving(false);
        setIsConfirming(false);

        if (fetchRemove.rejected.match(result)) {
            setRemoveError(result.payload ?? t('quizzes.failedToRemove'));
        }
    };

    // `size="sm"` is the compact padding of the design system (12/20px instead of
    // 16/32): this card holds four short lines, and the default spacing read as a
    // double margin around them.
    return (
        <Card
            size="sm"
            className="w-full transition-colors hover:ring-foreground/10"
        >
            {/* One body, not three stacked strips: title, one meta line and the
                action sit in a single row group, so the card reads as one item
                rather than as a header band plus a footer band. */}
            {/* No `items-start` here: it keeps the column at its content height, so
                `mt-auto` inside it has no slack to absorb and the statistics float
                mid-card. The column stretches; the action block opts out with
                `self-start`. */}
            {/* Two rows, stacked: the header row (title + actions, side by side) and
                the statistics row, which spans the whole card. The statistics used to
                live inside the header column, which halved their width and pushed
                them under the actions on a phone. */}
            <div className="px-(--card-spacing)">
                <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex min-w-0 items-center gap-2">
                            <Link
                                className="line-clamp-2 font-medium underline-offset-4 hover:underline"
                                to={`/quiz/${quiz._id}`}
                            >
                                {quiz.title}
                            </Link>
                            {quiz.isNew ? <NewBadge /> : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {t('quizzes.questions', { count: questionCount })}
                        </p>
                    </div>
                    {/* Both actions in one block, like the lectures list: as two
                    separate flex items of a justify-between row they drifted —
                    a short title left the pencil in the middle of the card. */}
                    <div className="flex shrink-0 items-center gap-1 self-start">
                        {canEdit ? (
                            <Button
                                asChild
                                variant="ghost"
                                size="icon-sm"
                                className="size-11 shrink-0 md:size-8"
                            >
                                <Link
                                    to={`/quiz/${quiz._id}/edit`}
                                    aria-label={t('quiz.edit')}
                                    title={t('quiz.edit')}
                                >
                                    <PencilIcon />
                                </Link>
                            </Button>
                        ) : null}
                        {canRemove ? (
                            <Dialog
                                open={isConfirming}
                                onOpenChange={handleConfirmOpenChange}
                            >
                                <DialogTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        className="size-11 shrink-0 md:size-8"
                                        disabled={isRemoving}
                                        aria-label={t('quizzes.remove', {
                                            title: quiz.title,
                                        })}
                                    >
                                        <TrashIcon />
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>
                                            {t('quizzes.removeTitle')}
                                        </DialogTitle>
                                        <DialogDescription>
                                            {t('quizzes.removeBody', {
                                                title: quiz.title,
                                            })}
                                        </DialogDescription>
                                    </DialogHeader>
                                    <DialogFooter>
                                        <Button
                                            variant="outline"
                                            disabled={isRemoving}
                                            onClick={() =>
                                                handleConfirmOpenChange(false)
                                            }
                                        >
                                            {t('common.cancel')}
                                        </Button>
                                        <Button
                                            variant="destructive"
                                            disabled={isRemoving}
                                            onClick={handleDelete}
                                        >
                                            {isRemoving ? (
                                                <>
                                                    <CircleNotchIcon className="animate-spin" />
                                                    {t('common.removing')}
                                                </>
                                            ) : (
                                                t('common.remove')
                                            )}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        ) : null}
                    </div>
                </div>
                {/* The statistics own the full width of the card: they are a line of
                    data under the header, not another column beside the actions. */}
                <div className="pt-3">
                    {mine && mine.count > 0 ? (
                        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
                            {/* Colour lives on the dot alone: three tinted numbers
                                read as a traffic light and make the card noisy. */}
                            <span
                                aria-hidden
                                className={
                                    lastPassed === null
                                        ? 'size-2 shrink-0 rounded-full bg-muted-foreground/40'
                                        : lastPassed
                                        ? 'size-2 shrink-0 rounded-full bg-emerald-500'
                                        : 'size-2 shrink-0 rounded-full bg-amber-500'
                                }
                            />
                            {/* Two joins instead of one sentence: on a phone the
                                line wraps, and a wrapped sentence breaks mid-phrase.
                                The short labels let it wrap between the three facts. */}
                            <span
                                title={
                                    lastPassed === null
                                        ? undefined
                                        : lastPassed
                                        ? t('quizzes.stats.passed')
                                        : t('quizzes.stats.failed')
                                }
                            >
                                <b className="font-medium text-foreground">
                                    {mine.average}%
                                </b>{' '}
                                {t('quizzes.stats.averageShort')}
                            </span>
                            <span aria-hidden className="text-border">
                                ·
                            </span>
                            <span>
                                {mine.last}% {t('quizzes.stats.lastShort')}
                            </span>
                            <span aria-hidden className="text-border">
                                ·
                            </span>
                            <span>
                                {mine.count}× {t('quizzes.stats.attemptsShort')}
                            </span>
                        </p>
                    ) : (
                        <p className="text-xs text-muted-foreground/70">
                            {t('quizzes.stats.notTried')}
                        </p>
                    )}
                </div>
            </div>
            {removeError ? (
                <div className="px-(--card-spacing)">
                    <Alert variant="destructive">
                        <AlertTitle>{t('quizzes.removeFailed')}</AlertTitle>
                        <AlertDescription className="text-destructive">
                            {removeError}
                        </AlertDescription>
                    </Alert>
                </div>
            ) : null}
        </Card>
    );
};
