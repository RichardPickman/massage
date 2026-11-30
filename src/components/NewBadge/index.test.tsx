import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NewBadge } from '.';

// The badge is a word, not a dot: a dot on a row says "something about this line"
// and leaves the reader to guess. The suite is pinned to English, so the Polish
// label is covered by the key-parity test rather than here.
describe('NewBadge', () => {
    it('carries the word, so the meaning does not depend on colour', () => {
        render(<NewBadge />);

        expect(screen.getByText('New')).toBeInTheDocument();
    });

    it('does not shrink or wrap inside a table cell', () => {
        render(<NewBadge />);

        const badge = screen.getByText('New');

        expect(badge.className).toContain('shrink-0');
    });
});
