import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FileUpload, MAX_IMAGE_BYTES } from '.';

const imageFile = (name = 'slide.png', type = 'image/png', size = 2048) => {
    const file = new File(['x'], name, { type });

    Object.defineProperty(file, 'size', { value: size });

    return file;
};

const setup = (overrides: Partial<Parameters<typeof FileUpload>[0]> = {}) => {
    const onSelectFiles = vi.fn();
    const removeImage = vi.fn();

    render(
        <FileUpload
            image={null}
            text="File unnamed"
            onSelectFiles={onSelectFiles}
            removeImage={removeImage}
            {...overrides}
        />
    );

    return {
        onSelectFiles,
        removeImage,
        zone: screen.getByTestId('image-drop-zone'),
    };
};

const drop = (zone: HTMLElement, files: File[]) =>
    fireEvent.drop(zone, { dataTransfer: { files, types: ['Files'] } });

describe('FileUpload', () => {
    it('offers both a drop hint and a picker', () => {
        setup();

        expect(
            screen.getByText('Drop an image here, or choose a file')
        ).toBeInTheDocument();
        expect(screen.getByText('Upload image')).toBeInTheDocument();
    });

    it('takes an image dropped on the zone', async () => {
        const { onSelectFiles, zone } = setup();
        const file = imageFile();

        drop(zone, [file]);

        await waitFor(() => expect(onSelectFiles).toHaveBeenCalledWith([file]));
    });

    it('still takes an image through the picker', async () => {
        const { onSelectFiles } = setup();
        const file = imageFile('picked.png');

        await userEvent.upload(screen.getByLabelText('Upload image'), file);

        await waitFor(() => expect(onSelectFiles).toHaveBeenCalledWith([file]));
    });

    it('rejects a file that is not an image and keeps the question untouched', async () => {
        const { onSelectFiles, zone } = setup();

        drop(zone, [imageFile('notes.pdf', 'application/pdf')]);

        await waitFor(() =>
            expect(screen.getByRole('alert')).toBeInTheDocument()
        );

        expect(onSelectFiles).not.toHaveBeenCalled();

        // The complaint now names the count and the reason in one line, so the
        // exact text is the message, not the reason alone.
        expect(screen.getByRole('alert').textContent).toContain(
            'Only image files can be attached to a question'
        );
    });

    it('rejects an image over the size limit', async () => {
        const { onSelectFiles, zone } = setup();

        drop(zone, [imageFile('huge.png', 'image/png', MAX_IMAGE_BYTES + 1)]);

        await waitFor(() =>
            expect(screen.getByRole('alert')).toBeInTheDocument()
        );

        expect(onSelectFiles).not.toHaveBeenCalled();
    });

    it('clears the complaint after a successful pick', async () => {
        const { zone } = setup();

        drop(zone, [imageFile('notes.pdf', 'application/pdf')]);
        await waitFor(() =>
            expect(screen.getByRole('alert')).toBeInTheDocument()
        );

        drop(zone, [imageFile('slide.png')]);
        await waitFor(() =>
            expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        );
    });

    it('replaces an existing image when another is dropped', async () => {
        const onSelectFiles = vi.fn();

        render(
            <FileUpload
                image="blob:preview"
                text="slide.png"
                onSelectFiles={onSelectFiles}
                removeImage={vi.fn()}
            />
        );

        const replacement = imageFile('replacement.png');

        drop(screen.getByTestId('image-drop-zone'), [replacement]);

        await waitFor(() =>
            expect(onSelectFiles).toHaveBeenCalledWith([replacement])
        );
    });

    it('marks the zone while a drag is over it', () => {
        const { zone } = setup();

        fireEvent.dragEnter(zone);

        expect(zone.className).toContain('border-primary');

        fireEvent.dragLeave(zone);

        expect(zone.className).not.toContain('border-primary');
    });

    it('does not let the browser navigate away on drop', () => {
        const { zone } = setup();
        const event = new Event('drop', { bubbles: true, cancelable: true });

        zone.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
    });
});

describe('FileUpload in lecture mode', () => {
    it('hands over every dropped file, in capture order', async () => {
        const { onSelectFiles, zone } = setup({
            multiple: true,
            showPreview: false,
        });

        const later = imageFile('IMG_20261201_143500.png');
        const earlier = imageFile('IMG_20261201_142000.png');

        drop(zone, [later, earlier]);

        await waitFor(() => expect(onSelectFiles).toHaveBeenCalled());

        expect(onSelectFiles.mock.calls[0][0]).toEqual([earlier, later]);
    });

    it('says so when the order could not be worked out', async () => {
        const { zone } = setup({ multiple: true, showPreview: false });

        drop(zone, [imageFile('bez-daty.png')]);

        await waitFor(() =>
            expect(
                screen.getByText(/Could not determine the order/)
            ).toBeInTheDocument()
        );
    });

    it('keeps the good files when one of the batch is not an image', async () => {
        const { onSelectFiles, zone } = setup({
            multiple: true,
            showPreview: false,
        });

        const good = imageFile('IMG_20261201_142000.png');
        const bad = imageFile('notes.pdf', 'application/pdf');

        drop(zone, [good, bad]);

        await waitFor(() => expect(onSelectFiles).toHaveBeenCalledWith([good]));

        expect(screen.getByRole('alert').textContent).toContain('1');
    });
});
