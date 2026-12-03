import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { QuestionView } from '../../services/models';
import { cn } from 'cn';
import { ButtonHandler, type QuestionViewState } from '../ButtonHandler';
import { ImageLightbox } from '../ImageLightbox';

interface QuestionProps {
    currentQuestion: QuestionView;
    currentState: QuestionViewState;
    onSelect: (id: string) => void;
    // `center` is for one question on a full screen; `start` for a list of them,
    // where centring each block would pad every one to the same height.
    align?: 'center' | 'start';
}

export const Question = ({
    currentState,
    currentQuestion,
    onSelect,
    align = 'center',
}: QuestionProps) => {
    const { t } = useTranslation();
    const isMultiple = currentQuestion.type === 'multiple';
    const { img } = currentQuestion;

    const imageSource = useMemo(() => {
        if (!img) {
            return null;
        }

        return typeof img === 'string' ? img : window.URL.createObjectURL(img);
    }, [img]);

    useEffect(
        () => () => {
            if (imageSource && imageSource.startsWith('blob:')) {
                window.URL.revokeObjectURL(imageSource);
            }
        },
        [imageSource]
    );

    return (
        // justify-center: a short question should sit in the middle of the
        // screen, not cling to the top of a half-empty card. gap-6 separates the
        // question from its answers; the answers themselves stay tight (gap-2)
        // because they are one group of alternatives.
        <div
            className={cn(
                'flex w-full flex-col items-center gap-6',
                // One question on an empty screen sits in the middle; a list of twelve
                // in the review must start at its own top, or every block is padded to
                // an equal height and the gaps read as empty space.
                align === 'center' ? 'flex-1 justify-center' : 'justify-start'
            )}
        >
            {imageSource ? (
                <ImageLightbox
                    src={imageSource}
                    alt={currentQuestion.question || t('common.questionImage')}
                    className="max-h-[40dvh] w-auto max-w-full object-contain"
                />
            ) : null}
            {currentQuestion.question ? (
                <p className="max-w-[65ch] text-center text-xl font-semibold text-balance">
                    {currentQuestion.question}
                </p>
            ) : null}
            {/* A student who is not told that several answers are correct will
                pick one, be graded wrong, and be right about the page being at
                fault. */}
            {isMultiple ? (
                <p className="-mt-3 text-sm text-muted-foreground">
                    {t('quiz.chooseAll')}
                </p>
            ) : null}
            {/* One group of alternatives: the answers are announced as a set, and
                each row says whether it is the chosen one. */}
            <div
                role="group"
                aria-label={t('quiz.answersGroup')}
                className="grid w-full gap-2 sm:grid-cols-2 sm:gap-3"
            >
                {currentQuestion.answers.map((answer) =>
                    answer.text ? (
                        <ButtonHandler
                            key={answer.id}
                            state={{
                                ...currentState,
                                answer,
                                multiple: isMultiple,
                                onSelect,
                            }}
                        />
                    ) : null
                )}
            </div>
        </div>
    );
};
