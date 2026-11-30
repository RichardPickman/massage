import { useLayoutEffect } from 'react';
import {
    redirect,
    useLoaderData,
    type LoaderFunctionArgs,
} from 'react-router-dom';
import LectureService from '../../services/Lecture';
import { isUnauthorised } from '../../services/errors';
import { useAppDispatch } from '../../store';
import { setImages } from '../../store/reducers/images';
import { NewBadge } from '../../components/NewBadge';
import { ImageSlider } from './ImageSlider';

interface LectureLoaderData {
    images: string[];
    // Present when the server judged this lecture new for the reader.
    isNew?: boolean;
}

export const Lecture = () => {
    const loaderData = useLoaderData() as LectureLoaderData;
    const dispatch = useAppDispatch();

    useLayoutEffect(() => {
        dispatch(setImages(loaderData.images));
    }, [dispatch, loaderData.images]);

    return (
        <div className="relative flex flex-1 flex-col">
            {/* The viewer is full-screen, so the badge has no header to live in: a
                corner mark above the image says it without taking space, and ignores
                pointer events so it never blocks a slide change. */}
            {loaderData.isNew ? (
                <div className="pointer-events-none absolute top-3 left-3 z-10">
                    <NewBadge />
                </div>
            ) : null}
            <ImageSlider />
        </div>
    );
};

export const loader = async ({ params }: LoaderFunctionArgs) => {
    const lectureId = params.id;

    if (!lectureId) {
        throw new Error('Lecture id is missing');
    }

    try {
        const { payload } = await LectureService.getLecture(lectureId);

        return payload;
    } catch (error) {
        // A guest following a shared link gets the sign-in form, not "Something
        // went wrong".
        if (isUnauthorised(error)) {
            return redirect('/auth/login');
        }

        throw error;
    }
};
