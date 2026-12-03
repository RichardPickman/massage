export interface Answer {
    id: string;
    text: string;
}

export interface Question {
    _id: string;
    question: string;
    answers: Answer[];
    correctAnswers: string[];
    img: string | File | null;
    // 'single' — one answer, 'multiple' — every correct one. Questions stored
    // before this field existed have no value; the reader treats a missing type
    // as single choice, which is what they were written as.
    type?: QuestionType;
}

export type QuestionType = 'single' | 'multiple';

// Questions held by the constructor have no id until they are saved.
export type QuestionView = Omit<Question, '_id'> & { _id?: string };

export interface Quiz {
    _id: string;
    title: string;
    questions: Question[];
    // Percentage needed to pass. Absent on quizzes created before the field
    // existed, which is why the result view treats "no threshold" as "no verdict".
    threshold?: number;
    // Decided by the server for this reader; also present on the play view, so an
    // item opened from a direct link still says it is new.
    isNew?: boolean;
    createdAt?: string;
}

export interface QuizPayload {
    title: string;
    questions: string[];
    threshold?: number;
}

export interface QuizSummary {
    _id: string;
    title: string;
    questions: string[];
    // Missing on records created before the API started storing the author.
    author?: string;
    // Present only for quizzes created after the schema gained timestamps; the
    // 27 that came before have no date, and undated means "never new".
    createdAt?: string;
    // Decided by the server: the record appeared after this reader's last visit.
    isNew?: boolean;
}

export interface Lecture {
    _id: string;
    topic: string;
    // Same rule as a quiz: dated records can be new, undated ones cannot.
    createdAt?: string;
    isNew?: boolean;
    images: string[];
    teacher: string[];
    lesson: string[];
    date: string;
    // Missing on records created before the API started storing the author.
    author?: string;
}

// The edit form needs the stored S3 keys as well as the signed preview URLs.
export interface LectureDetails extends Lecture {
    imageKeys: string[];
}
