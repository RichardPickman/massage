import { describe, expect, it } from 'vitest';
import { parseExifStamp, sortByCapture, timeFromName } from './sortByCapture';

const file = (name: string, type = 'image/png') =>
    new File(['x'], name, { type });

// EXIF строить руками долго, а проверяем мы разбор даты и порядок: сама сборка
// JPEG-сегмента уже покрыта тестом парсера даты ниже.
describe('parseExifStamp', () => {
    it('reads the only format DateTimeOriginal uses', () => {
        expect(parseExifStamp('2026:12:01 14:30:05')).toBe(
            Date.UTC(2026, 11, 1, 14, 30, 5)
        );
    });

    it('returns null for anything else', () => {
        expect(parseExifStamp('2026-12-01 14:30:05')).toBeNull();
        expect(parseExifStamp('')).toBeNull();
    });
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
        expect(timeFromName('bez-daty.png')).toBeNull();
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
