import { useTranslation } from 'react-i18next';

// The word, not a dot. A dot on a row says "something about this line" and leaves
// the reader to guess; a short label is read in place and translates.
//
// It is deliberately not a colour-only signal: the text itself carries the meaning,
// so a reader who cannot separate the accent from the background still gets it.
export const NewBadge = () => {
    const { t } = useTranslation();

    return (
        <span className="inline-flex shrink-0 items-center rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[0.625rem] font-medium tracking-[0.08em] text-primary uppercase">
            {t('common.new')}
        </span>
    );
};
