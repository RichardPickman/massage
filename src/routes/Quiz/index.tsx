import {
    redirect,
    useLoaderData,
    type LoaderFunctionArgs,
} from 'react-router-dom';
import { RequireAuth } from '../../components/RequireAuth';
import { Quiz, loader as quizLoader } from '../../pages/Quiz';
import { QuizConstructor } from '../../pages/QuizConstructor';
import { Quizzes, loader as quizzesLoader } from '../../pages/Quizzes';
import QuizService from '../../services/Quiz';
import { isUnauthorised } from '../../services/errors';
import type { Quiz as QuizModel } from '../../services/models';

// The editor needs the keys, which only the owner may see: the loader asks the
// `edit` endpoint, not the reader one, and the server refuses anyone else.
export const editLoader = async ({ params }: LoaderFunctionArgs) => {
    if (!params.id) {
        return redirect('/quiz');
    }

    try {
        const { payload } = await QuizService.getQuizForEdit(params.id);

        return payload;
    } catch (error) {
        if (isUnauthorised(error)) {
            return redirect('/auth/login');
        }

        throw error;
    }
};

const QuizEdit = () => {
    const quiz = useLoaderData() as QuizModel;

    return (
        <QuizConstructor
            initial={{
                id: quiz._id,
                title: quiz.title,
                threshold: quiz.threshold ?? 50,
                questions: quiz.questions,
            }}
        />
    );
};

export const quizRouter = [
    {
        path: 'quiz',
        children: [
            {
                index: true,
                element: <Quizzes />,
                loader: quizzesLoader,
            },
            {
                path: ':id',
                element: <Quiz />,
                loader: quizLoader,
                // The attempt owns the whole screen below the header.
                handle: { fullBleed: true },
            },
            {
                path: ':id/edit',
                element: (
                    <RequireAuth>
                        <QuizEdit />
                    </RequireAuth>
                ),
                loader: editLoader,
            },
            {
                path: 'constructor',
                element: (
                    <RequireAuth>
                        <QuizConstructor />
                    </RequireAuth>
                ),
            },
        ],
    },
];
