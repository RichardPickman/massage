import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AnswerWithCheckbox } from '.';

const noop = () => {};

const renderRow = (predefinedCheckbox: boolean) =>
    render(
        <AnswerWithCheckbox
            id="a"
            addAnswer={noop}
            handleCorrectAnswer={noop}
            removeEmpty={noop}
            predefinedText="Kauter"
            predefinedCheckbox={predefinedCheckbox}
            number={1}
        />
    );

describe('AnswerWithCheckbox', () => {
    // The bug: the row kept its own copy of the tick, so when a single-choice click
    // moved the key to another answer, both rows stayed green and the saved one
    // looked arbitrary.
    it('follows the tick handed down by the parent', () => {
        const { rerender } = renderRow(false);
        const box = screen.getByRole('checkbox');

        expect(box).toHaveAttribute('aria-checked', 'false');

        rerender(
            <AnswerWithCheckbox
                id="a"
                addAnswer={noop}
                handleCorrectAnswer={noop}
                removeEmpty={noop}
                predefinedText="Kauter"
                predefinedCheckbox
                number={1}
            />
        );

        expect(screen.getByRole('checkbox')).toHaveAttribute(
            'aria-checked',
            'true'
        );
    });

    it('drops the tick when the parent takes it away', () => {
        const { rerender } = renderRow(true);

        expect(screen.getByRole('checkbox')).toHaveAttribute(
            'aria-checked',
            'true'
        );

        rerender(
            <AnswerWithCheckbox
                id="a"
                addAnswer={noop}
                handleCorrectAnswer={noop}
                removeEmpty={noop}
                predefinedText="Kauter"
                predefinedCheckbox={false}
                number={1}
            />
        );

        expect(screen.getByRole('checkbox')).toHaveAttribute(
            'aria-checked',
            'false'
        );
    });

    it('asks the parent to change the key instead of flipping itself', () => {
        const handleCorrectAnswer = vi.fn();

        render(
            <AnswerWithCheckbox
                id="a"
                addAnswer={noop}
                handleCorrectAnswer={handleCorrectAnswer}
                removeEmpty={noop}
                predefinedText="Kauter"
                predefinedCheckbox={false}
                number={1}
            />
        );

        screen.getByRole('checkbox').click();

        expect(handleCorrectAnswer).toHaveBeenCalledWith('a');
    });
});
