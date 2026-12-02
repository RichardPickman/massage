// Порядок страниц лекции при загрузке пачки фотографий.
//
// Браузер и файловый пикер отдают файлы в произвольном порядке, а страница лекции
// имеет значение. Сортировать по времени модификации нельзя: оно меняется при
// копировании и пересылке. Поэтому три ключа по очереди:
//
//   1. EXIF DateTimeOriginal — дата съёмки, одинаковый тег на iPhone, Pixel,
//      Xiaomi, Samsung и LG; читается библиотекой exifr, которая знает HEIC,
//      TIFF и PNG с eXIf, а не только JPEG;
//   2. дата из имени файла — IMG_20261201_143005, PXL_20261201_143005123,
//      2026-12-01 14.30.05, screenshot-2026-12-01-14-30-05;
//   3. исходный порядок — последний резерв, если оба ключа пусты.
//
// Файл без обоих ключей не теряется: он остаётся на своём месте в исходной пачке
// (в конце, после датированных), а вызывающая сторона получает признак, что
// порядок не определён, чтобы попросить человека перетащить строки руками.
//
// exifr подключён динамическим импортом: он нужен только тому, кто загружает
// лекцию, поэтому в основном бандле приложения его нет.

const EXIF_TAG = 'DateTimeOriginal';

const FILENAME_DATE = [
    // IMG_20261201_143005 / PXL_20261201_143005123 / VID_20261201_143005
    /(?<year>\d{4})(?<month>\d{2})(?<day>\d{2})[_ -](?<hour>\d{2})(?<minute>\d{2})(?<second>\d{2})/,
    // 2026-12-01 14.30.05 / 2026-12-01-14-30-05 / 2026.12.01_14-30-05
    /(?<year>\d{4})[-.](?<month>\d{2})[-.](?<day>\d{2})[ _T-](?<hour>\d{2})[-.:](?<minute>\d{2})[-.:](?<second>\d{2})/,
];

// Дата из имени файла в миллисекундах. Локальное время: снимки делают в одном
// часовом поясе, и сравнивать их между собой важнее, чем с UTC.
export const timeFromName = (name: string): number | null => {
    for (const pattern of FILENAME_DATE) {
        const match = pattern.exec(name);

        if (match?.groups) {
            const { year, month, day, hour, minute, second } = match.groups;
            const stamp = Date.UTC(
                Number(year),
                Number(month) - 1,
                Number(day),
                Number(hour),
                Number(minute),
                Number(second)
            );

            if (!Number.isNaN(stamp)) {
                return stamp;
            }
        }
    }

    return null;
};

// Дата съёмки из EXIF. Битый, чужой или вовсе не изображение файл просто даёт
// null: одна странная фотография не должна ломать всю пачку.
export const timeFromExif = async (file: File): Promise<number | null> => {
    try {
        const exifr = (await import('exifr')).default;
        const parsed = await exifr.parse(file, [EXIF_TAG]);
        const value = parsed?.[EXIF_TAG];

        return value instanceof Date && !Number.isNaN(value.getTime())
            ? value.getTime()
            : null;
    } catch {
        return null;
    }
};

export const timeOf = async (file: File): Promise<number | null> =>
    (await timeFromExif(file)) ?? timeFromName(file.name);

// Сортировка пачки: сначала те, у кого есть время, между собой по времени, затем
// те, у кого нет — в исходном порядке. Возвращает и признак, что порядок полный.
export const sortByCapture = async (
    files: File[]
): Promise<{ files: File[]; ordered: boolean }> => {
    const timed: { file: File; time: number }[] = [];
    const untimed: File[] = [];

    for (const file of files) {
        const time = await timeOf(file);

        if (time === null) {
            untimed.push(file);
        } else {
            timed.push({ file, time });
        }
    }

    timed.sort((left, right) => left.time - right.time);

    return {
        files: [...timed.map((item) => item.file), ...untimed],
        ordered: untimed.length === 0,
    };
};
