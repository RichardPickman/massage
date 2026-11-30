import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UserService from '../services/User';
import { makeStore, signIn } from '../test/helpers';
import { useMarkSeen } from './useMarkSeen';

// The rule rots when duplicated across pages: a new list forgets to call it and
// nothing fails loudly. It lives in a hook, and the hook's contract is what these
// cases pin.

// A named component, not an inline arrow: an anonymous returned component has no
// display name, which the lint rules forbid.
const makeWrapper = (store: ReturnType<typeof makeStore>) => {
    const Wrapper = ({ children }: { children: React.ReactNode }) => (
        <Provider store={store}>{children}</Provider>
    );

    return Wrapper;
};

describe('useMarkSeen', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('marks the visit once the list is mounted', () => {
        const markSeen = vi
            .spyOn(UserService, 'markSeen')
            .mockResolvedValue({} as never);
        const store = makeStore();

        signIn(store);

        renderHook(() => useMarkSeen(), { wrapper: makeWrapper(store) });

        expect(markSeen).toHaveBeenCalledTimes(1);
    });

    it('marks nothing for a guest', () => {
        const markSeen = vi
            .spyOn(UserService, 'markSeen')
            .mockResolvedValue({} as never);

        renderHook(() => useMarkSeen(), { wrapper: makeWrapper(makeStore()) });

        expect(markSeen).not.toHaveBeenCalled();
    });

    it('does not mark twice when two lists mount in one visit', () => {
        // Leaving lectures for quizzes is the same visit; a second write would only
        // repeat itself.
        const markSeen = vi
            .spyOn(UserService, 'markSeen')
            .mockResolvedValue({} as never);
        const store = makeStore();

        signIn(store);

        const { rerender } = renderHook(() => useMarkSeen(), {
            wrapper: makeWrapper(store),
        });

        rerender();

        expect(markSeen).toHaveBeenCalledTimes(1);
    });
});
