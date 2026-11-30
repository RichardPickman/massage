import { useEffect, useRef } from 'react';

import UserService from '../services/User';
import { useAppSelector } from '../store';

// One rule, one place: the visit is marked after a list has been rendered, and never
// in a loader or on page load — marking earlier would hide a novelty from a reader
// who never saw it.
//
// It is a hook rather than a snippet copied into each list because the rule is the
// kind that rots when duplicated: a new list page would simply forget to call it,
// and nothing would fail loudly.
export const useMarkSeen = () => {
    const { isAuth } = useAppSelector((state) => state.auth);
    const marked = useRef(false);

    useEffect(() => {
        // Two lists can mount one after the other during a single visit; one mark is
        // enough, and a second request would only repeat the same write.
        if (!isAuth || marked.current) {
            return;
        }

        marked.current = true;

        UserService.markSeen().catch(() => {
            // A missed mark only means the badges stay one visit longer.
            marked.current = false;
        });
    }, [isAuth]);
};
