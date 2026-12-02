// Порядок страниц лекции при загрузке пачки фотографий.
//
// Браузер и файловый пикер отдают файлы в произвольном порядке, а страница лекции
// имеет значение. Сортировать по времени модификации нельзя: оно меняется при
// копировании. Поэтому три ключа по очереди:
//
//   1. EXIF DateTimeOriginal — дата съёмки, одинаковый тег на iPhone, Pixel,
//      Xiaomi, Samsung и LG; его пишет камера в момент снимка;
//   2. дата из имени файла — IMG_20261201_143005, PXL_20261201_143005123,
//      2026-12-01 14.30.05, screenshot-2026-12-01-14-30-05;
//   3. исходный порядок — последний резерв, если оба ключа пусты.
//
// Файл без обоих ключей не теряется и не уезжает в конец: он остаётся на своём
// месте в исходной пачке, а вызывающая сторона получает признак, что порядок не
// определён, чтобы попросить человека перетащить строки руками.

export interface OrderedFile {
    file: File;
    // 0 — порядок известен по EXIF, 1 — по имени, null — не определён.
    rank: number | null;
}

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

// EXIF-парсер без библиотеки: нужен один тег из одного сегмента JPEG. Читаем
// только APP1, идём по IFD0 до ExifIFD и берём DateTimeOriginal (0x9003).
// Обрезанный или нестандартный файл просто даёт null — это штатный случай.
export const timeFromExif = async (file: File): Promise<number | null> => {
    const HEAD = 128 * 1024;

    if (!/^image\/jpe?g$/i.test(file.type)) {
        return null;
    }

    const buffer = await file.slice(0, HEAD).arrayBuffer();
    const view = new DataView(buffer);

    if (view.getUint16(0) !== 0xffd8) {
        return null;
    }

    let offset = 2;

    while (offset + 4 < view.byteLength) {
        const marker = view.getUint16(offset);

        // 0xFFE1 — APP1; всё остальное до него пропускаем.
        if (marker === 0xffe1) {
            const length = view.getUint16(offset + 2);

            if (offset + 4 + length > view.byteLength) {
                return null;
            }

            const exifStart = offset + 4 + 6; // "Exif\0\0"

            return readExifDate(view, exifStart);
        }

        if ((marker & 0xff00) !== 0xff00) {
            return null;
        }

        offset += 2 + view.getUint16(offset + 2);
    }

    return null;
};

const readExifDate = (view: DataView, start: number): number | null => {
    const little = view.getUint16(start) === 0x4949;
    const read16 = (at: number) => view.getUint16(at, little);
    const read32 = (at: number) => view.getUint32(at, little);

    if (read16(start) !== 0x4949 && read16(start) !== 0x4d4d) {
        return null;
    }

    const ifd0 = start + read32(start + 4);
    const exifPointerTag = 0x8769;

    let exifIfd: number | null = null;
    const entries = read16(ifd0);

    for (let index = 0; index < entries; index += 1) {
        const entry = ifd0 + 2 + index * 12;

        if (read16(entry) === exifPointerTag) {
            exifIfd = start + read32(entry + 8);
        }
    }

    if (exifIfd === null) {
        return null;
    }

    const exifEntries = read16(exifIfd);

    for (let index = 0; index < exifEntries; index += 1) {
        const entry = exifIfd + 2 + index * 12;

        if (read16(entry) !== 0x9003) {
            continue;
        }

        // Строка длиннее 4 байт лежит не в самом тэге, а по смещению.
        const size = read32(entry + 4);

        if (size <= 4) {
            return null;
        }

        const at = start + read32(entry + 8);
        let text = '';

        for (let byte = 0; byte < 19; byte += 1) {
            const code = view.getUint8(at + byte);

            if (code === 0) break;

            text += String.fromCharCode(code);
        }

        return parseExifStamp(text);
    }

    return null;
};

// "2026:12:01 14:30:05" — единственный формат DateTimeOriginal.
export const parseExifStamp = (text: string): number | null => {
    const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(
        text
    );

    if (!match) {
        return null;
    }

    const [, year, month, day, hour, minute, second] = match.map(Number);

    return Date.UTC(year, month - 1, day, hour, minute, second);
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
