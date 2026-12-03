import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sortByCapture, timeFromName } from './sortByCapture';

// exifr тянется динамическим импортом, поэтому подменяем модуль: тесту не нужны
// настоящие байты JPEG, зато нужен HEIC, дата в котором есть только в EXIF.
const parse = vi.fn();

vi.mock('exifr', () => ({ default: { parse } }));

const file = (name: string, type = 'image/png') =>
    new File(['x'], name, { type });

beforeEach(() => {
    parse.mockReset();
    parse.mockResolvedValue(null);
});

describe('timeFromName', () => {
    it('reads the Android and Pixel names', () => {
        expect(timeFromName('IMG_20261201_143005.png')).toBe(
            Date.UTC(2026, 11, 1, 14, 30, 5)
        );

        expect(timeFromName('PXL_20261201_143005123.png')).toBe(
            Date.UTC(2026, 11, 1, 14, 30, 5)
        );
    });

    it('reads a timestamp with separators', () => {
        expect(timeFromName('2026-12-01 14.30.05.png')).toBe(
            Date.UTC(2026, 11, 1, 14, 30, 5)
        );
    });

    it('returns null when the name carries no date', () => {
        expect(timeFromName('slajd-01.png')).toBeNull();
        expect(timeFromName('IMG_1234.HEIC')).toBeNull();
    });
});

describe('sortByCapture', () => {
    it('puts the pages in the order they were photographed', async () => {
        const { files, ordered } = await sortByCapture([
            file('IMG_20261201_143500.png'),
            file('IMG_20261201_142000.png'),
            file('IMG_20261201_143000.png'),
        ]);

        expect(files.map((item) => item.name)).toEqual([
            'IMG_20261201_142000.png',
            'IMG_20261201_143000.png',
            'IMG_20261201_143500.png',
        ]);

        expect(ordered).toBe(true);
    });

    it('orders HEIC photos, whose names carry no date at all', async () => {
        parse
            .mockResolvedValueOnce({
                DateTimeOriginal: new Date('2026-12-01T15:00:00Z'),
            })
            .mockResolvedValueOnce({
                DateTimeOriginal: new Date('2026-12-01T14:00:00Z'),
            });

        const { files, ordered } = await sortByCapture([
            file('IMG_0042.HEIC', 'image/heic'),
            file('IMG_0041.HEIC', 'image/heic'),
        ]);

        expect(files.map((item) => item.name)).toEqual([
            'IMG_0041.HEIC',
            'IMG_0042.HEIC',
        ]);

        expect(ordered).toBe(true);
    });

    it('trusts EXIF over the name', async () => {
        // Первый файл читается без даты, второй — с датой съёмки на 09:00, то
        // есть раньше, чем его имя могло бы подсказать (если бы в нём была дата).
        parse.mockResolvedValueOnce(null).mockResolvedValueOnce({
            DateTimeOriginal: new Date('2026-12-01T09:00:00Z'),
        });

        const { files } = await sortByCapture([
            file('IMG_20261201_183000.png'),
            file('przeniesione.png'),
        ]);

        expect(files[0].name).toBe('przeniesione.png');
    });

    it('survives a file exifr refuses to read', async () => {
        parse.mockRejectedValueOnce(new Error('broken header'));

        const { files, ordered } = await sortByCapture([
            file('IMG_20261201_142000.png'),
            file('zepsuty.png'),
        ]);

        expect(files.map((item) => item.name)).toEqual([
            'IMG_20261201_142000.png',
            'zepsuty.png',
        ]);

        expect(ordered).toBe(false);
    });

    it('keeps files without a date after the dated ones, in the given order', async () => {
        const { files, ordered } = await sortByCapture([
            file('bez-daty.png'),
            file('IMG_20261201_142000.png'),
            file('też-bez.png'),
        ]);

        expect(files.map((item) => item.name)).toEqual([
            'IMG_20261201_142000.png',
            'bez-daty.png',
            'też-bez.png',
        ]);

        expect(ordered).toBe(false);
    });

    it('leaves a fully undated batch exactly as it came', async () => {
        const { files, ordered } = await sortByCapture([
            file('b.png'),
            file('a.png'),
        ]);

        expect(files.map((item) => item.name)).toEqual(['b.png', 'a.png']);
        expect(ordered).toBe(false);
    });
});
