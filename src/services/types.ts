export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestPayload {
    url: string;
    method: HttpMethod;
    headers?: Record<string, string>;
    body?: BodyInit;
    credentials?: RequestCredentials;
}

export interface ApiResponse<T> {
    message: string;
    // Present on the responses whose message is shown to a user; see
    // src/i18n/serverMessages.ts for the mapping.
    code?: string;
    payload: T;
}

// What a paged read answers with: one page of rows plus the numbers a
// paginator needs.
export interface Page<T> {
    items: T[];
    total: number;
    page: number;
    limit: number;
    pages: number;
}

// What the admin panel reads: one code that admits everybody, not a pair of
// address+code. The server owns the value; the panel only displays it.
export interface RegistrationCode {
    code: string;
}

// One row of the admin user list. The password hash never leaves the database,
// so there is nothing here that a browser should not see.
export interface AdminUser {
    id: string;
    user: string;
    email: string;
    role: 'user' | 'admin';
}

export interface AdminUserPage {
    items: AdminUser[];
    total: number;
    page: number;
    pages: number;
    limit: number;
}

export interface SubmittedAnswer {
    questionId: string;
    selected: string[];
}

export interface QuestionResult {
    questionId: string;
    correct: boolean;
    correctAnswers: string[];
    // Snapshot of the question at submission time. Optional because attempts
    // made before the field existed carry no snapshot.
    questionText?: string;
    answers?: { id: string; text: string }[];
}

export interface StoredAnswer {
    question: string;
    selected: string[];
    // Snapshot fields, written by the server on submit. Absent on attempts made
    // before snapshots existed.
    questionText?: string;
    answers?: { id: string; text: string }[];
    correctAnswers?: string[];
    correct?: boolean;
}

export interface Attempt {
    _id: string;
    user: string;
    quiz: string;
    correctCount: number;
    questionCount: number;
    percent: number;
    answers: StoredAnswer[];
    createdAt: string;
    updatedAt: string;
}

// What POST quiz/:id/submit answers with. The results carry the correct
// answers, which is the only time the server hands them out.
export interface SubmitResult {
    attempt: Attempt;
    correctCount: number;
    questionCount: number;
    percent: number;
    // null when the quiz was created before thresholds existed: the attempt is
    // shown without a pass/fail verdict rather than being failed retroactively.
    threshold: number | null;
    passed: boolean | null;
    results: QuestionResult[];
}

export interface AttemptSummary {
    count: number;
    best: number;
    average: number;
    last: number;
}

export interface AttemptHistoryEntry {
    percent: number;
    createdAt: string;
    // The verdict as it was scored: the threshold lives on the attempt, so raising
    // a quiz's threshold later does not repaint old results.
    passed?: boolean | null;
}

export interface QuizStats extends AttemptSummary {
    history: AttemptHistoryEntry[];
}

export interface OverallStats extends AttemptSummary {
    quizzes: (QuizStats & { quizId: string; title: string })[];
}
