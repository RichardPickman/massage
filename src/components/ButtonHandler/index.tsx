import type { Answer } from '../../services/models';
import { Button } from '../ui/button';
import { answerRowClass } from './answerRow';
import { IsFinished } from './Strategies/isFinished';
import { ShowAnswer } from './Strategies/showAnswer';

export interface QuestionViewState {
    correctAnswers: string[];
    currentAnswers: string[];
    isFinished: boolean;
    showAnswers: boolean;
}

export interface AnswerButtonState extends QuestionViewState {
    answer: Answer;
    onSelect: (id: string) => void;
    // Several correct answers mean several picks: a square marker says so, and
    // colour alone would read as "one of these".
    multiple?: boolean;
}

interface ButtonHandlerProps {
    state: AnswerButtonState;
}

export const ButtonHandler = ({ state }: ButtonHandlerProps) => {
    const {
        isFinished,
        showAnswers,
        answer,
        currentAnswers,
        multiple,
        onSelect,
    } = state;

    if (showAnswers) {
        return <ShowAnswer state={state} />;
    }

    if (isFinished) {
        return <IsFinished state={state} />;
    }

    const isSelected = currentAnswers.includes(answer.id);

    return (
        <Button
            variant={isSelected ? 'default' : 'outline'}
            className={answerRowClass}
            // The choice is carried by colour alone; a screen reader needs the
            // state as an attribute, or a selected answer reads like any other.
            aria-pressed={isSelected}
            onClick={() => onSelect(answer.id)}
        >
            {multiple ? (
                <span
                    aria-hidden
                    className={
                        isSelected
                            ? 'mr-2.5 flex size-4 shrink-0 items-center justify-center rounded-[3px] border border-current bg-current'
                            : 'mr-2.5 size-4 shrink-0 rounded-[3px] border border-current'
                    }
                />
            ) : null}
            <span className="min-w-0">{answer.text}</span>
        </Button>
    );
};
