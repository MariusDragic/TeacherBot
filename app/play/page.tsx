'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

interface Question {
    questionIndex: number;
    vocabularyEntryId: number;
    french: string;
    english: string;
    acceptedVariants: string[];
    example: string | null;
    tips: string | null;
}

interface AnswerResult {
    id: number;
    vocabularyEntryId: number;
    questionIndex: number;
    promptFrench: string;
    expectedEnglish: string;
    userAnswer: string;
    score: number;
    verdict: string;
    explanation: string;
    matchedTarget?: string;
    acceptedVariants?: string[];
    method?: string;
}

interface SessionData {
    sessionId: number;
    totalQuestions: number;
    isReducedSession: boolean;
    availableEntries: number;
    questions: Question[];
}

interface SessionCompletion {
    percentage: number;
    totalScore: number;
    totalQuestions: number;
    bestScore: number;
    isBestScore: boolean;
}

type GamePhase = 'start' | 'playing' | 'feedback' | 'summary';

function ScoreBadge({ score }: { score: number }) {
    const color =
        score >= 0.9
            ? 'bg-emerald-100 text-emerald-700'
            : score >= 0.7
                ? 'bg-blue-100 text-blue-700'
                : score >= 0.5
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-red-100 text-red-700';
    return (
        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${color}`}>
            {score.toFixed(1)}
        </span>
    );
}

function VerdictBadge({ verdict }: { verdict: string }) {
    const config: Record<string, { bg: string; label: string }> = {
        exact: { bg: 'bg-emerald-100 text-emerald-700', label: 'Exact' },
        acceptable_variant: { bg: 'bg-blue-100 text-blue-700', label: 'Accepted Variant' },
        close_synonym: { bg: 'bg-sky-100 text-sky-700', label: 'Close Synonym' },
        partially_correct: { bg: 'bg-amber-100 text-amber-700', label: 'Partially Correct' },
        wrong: { bg: 'bg-red-100 text-red-700', label: 'Wrong' },
    };
    const c = config[verdict] || config.wrong;
    return (
        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${c.bg}`}>
            {c.label}
        </span>
    );
}

export default function PlayPage() {
    const [phase, setPhase] = useState<GamePhase>('start');
    const [session, setSession] = useState<SessionData | null>(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answer, setAnswer] = useState('');
    const [answers, setAnswers] = useState<AnswerResult[]>([]);
    const [currentFeedback, setCurrentFeedback] = useState<AnswerResult | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isGrading, setIsGrading] = useState(false);
    const [completion, setCompletion] = useState<SessionCompletion | null>(null);
    const [entryCount, setEntryCount] = useState<number | null>(null);
    const [showAnswer, setShowAnswer] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // Fetch entry count on mount
    useEffect(() => {
        fetch('/api/vocabulary')
            .then((r) => r.json())
            .then((data) => setEntryCount(Array.isArray(data) ? data.length : 0))
            .catch(() => setEntryCount(0));
    }, []);

    const startSession = async (retryIds?: number[]) => {
        setIsLoading(true);
        try {
            const res = await fetch('/api/session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(retryIds ? { retryEntryIds: retryIds } : {}),
            });
            if (!res.ok) {
                const err = await res.json();
                alert(err.error || 'Failed to start session');
                return;
            }
            const data: SessionData = await res.json();
            setSession(data);
            setCurrentIndex(0);
            setAnswers([]);
            setCurrentFeedback(null);
            setCompletion(null);
            setAnswer('');
            setShowAnswer(false);
            setPhase('playing');
        } finally {
            setIsLoading(false);
        }
    };

    const submitAnswer = async () => {
        if (!session || isGrading) return;
        const q = session.questions[currentIndex];
        setIsGrading(true);
        try {
            const res = await fetch(`/api/session/${session.sessionId}/answer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    vocabularyEntryId: q.vocabularyEntryId,
                    questionIndex: currentIndex,
                    userAnswer: answer,
                    promptFrench: q.french,
                    expectedEnglish: q.english,
                }),
            });
            const result: AnswerResult = await res.json();
            setCurrentFeedback(result);
            setAnswers((prev) => [...prev, result]);
            setPhase('feedback');
        } catch {
            alert('Failed to submit answer');
        } finally {
            setIsGrading(false);
        }
    };

    const skipQuestion = async () => {
        if (!session) return;
        const q = session.questions[currentIndex];
        const result: AnswerResult = {
            id: 0,
            vocabularyEntryId: q.vocabularyEntryId,
            questionIndex: currentIndex,
            promptFrench: q.french,
            expectedEnglish: q.english,
            userAnswer: '(skipped)',
            score: 0,
            verdict: 'wrong',
            explanation: 'Question was skipped.',
            matchedTarget: q.english,
        };
        // Save skip as answer
        try {
            const res = await fetch(`/api/session/${session.sessionId}/answer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    vocabularyEntryId: q.vocabularyEntryId,
                    questionIndex: currentIndex,
                    userAnswer: '',
                    promptFrench: q.french,
                    expectedEnglish: q.english,
                }),
            });
            if (res.ok) {
                const saved = await res.json();
                result.id = saved.id;
                result.score = saved.score;
                result.verdict = saved.verdict;
                result.explanation = saved.explanation;
            }
        } catch { /* fallback to local result */ }
        setCurrentFeedback(result);
        setAnswers((prev) => [...prev, result]);
        setPhase('feedback');
    };

    const nextQuestion = async () => {
        if (!session) return;
        const nextIdx = currentIndex + 1;
        if (nextIdx >= session.totalQuestions) {
            // Complete session
            setIsLoading(true);
            try {
                const res = await fetch(`/api/session/${session.sessionId}/complete`, {
                    method: 'POST',
                });
                const data: SessionCompletion = await res.json();
                setCompletion(data);
                setPhase('summary');
            } finally {
                setIsLoading(false);
            }
        } else {
            setCurrentIndex(nextIdx);
            setAnswer('');
            setCurrentFeedback(null);
            setShowAnswer(false);
            setPhase('playing');
        }
    };

    // Keyboard shortcuts
    const handleKeyDown = useCallback(
        (e: KeyboardEvent) => {
            if (phase === 'playing' && e.key === 'Enter' && !isGrading) {
                e.preventDefault();
                submitAnswer();
            }
            if (phase === 'feedback' && (e.key === 'n' || e.key === 'N' || e.key === 'Enter')) {
                e.preventDefault();
                nextQuestion();
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [phase, answer, isGrading, currentIndex, session]
    );

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    // Auto-focus input
    useEffect(() => {
        if (phase === 'playing' && inputRef.current) {
            inputRef.current.focus();
        }
    }, [phase, currentIndex]);

    const runningScore = answers.reduce((s, a) => s + a.score, 0);
    const currentQuestion = session?.questions[currentIndex];

    // START SCREEN
    if (phase === 'start') {
        return (
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-surface-900">Training Session</h1>
                    <p className="text-surface-500 mt-1">Test your French → English vocabulary knowledge</p>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-8 text-center max-w-md mx-auto">
                    <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-primary-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-semibold mb-2">Ready to practice?</h2>
                    {entryCount !== null && (
                        <p className="text-sm text-surface-500 mb-6">
                            {entryCount === 0
                                ? 'No entries in your library. Add some words first!'
                                : entryCount < 15
                                    ? `You have ${entryCount} entries. A full session uses 15.`
                                    : `${entryCount} entries available`}
                        </p>
                    )}
                    <button
                        onClick={() => startSession()}
                        disabled={isLoading || entryCount === 0}
                        className="px-8 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    >
                        {isLoading ? 'Starting...' : 'Start Session'}
                    </button>
                    <p className="text-xs text-surface-400 mt-4">
                        Press <kbd className="px-1.5 py-0.5 bg-surface-100 rounded text-surface-600 font-mono text-[10px]">Enter</kbd> to submit, <kbd className="px-1.5 py-0.5 bg-surface-100 rounded text-surface-600 font-mono text-[10px]">N</kbd> for next
                    </p>
                </div>
            </div>
        );
    }

    // PLAYING SCREEN
    if (phase === 'playing' && currentQuestion) {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold text-surface-900">Training</h1>
                    <div className="flex items-center gap-4 text-sm">
                        <span className="text-surface-500">
                            Question <span className="font-semibold text-surface-900">{currentIndex + 1}</span>/{session?.totalQuestions}
                        </span>
                        <span className="px-3 py-1 bg-primary-50 text-primary-700 rounded-full font-medium">
                            Score: {runningScore.toFixed(1)}
                        </span>
                    </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-surface-100 rounded-full h-2">
                    <div
                        className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${((currentIndex) / (session?.totalQuestions || 1)) * 100}%` }}
                    />
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-8 max-w-2xl mx-auto">
                    <p className="text-sm text-surface-400 mb-2 font-medium uppercase tracking-wider">How do you say in English:</p>
                    <p className="text-2xl font-semibold text-surface-900 mb-8 leading-relaxed">
                        {currentQuestion.french}
                    </p>

                    <div className="space-y-4">
                        <input
                            ref={inputRef}
                            type="text"
                            value={answer}
                            onChange={(e) => setAnswer(e.target.value)}
                            placeholder="Type your answer..."
                            className="w-full px-4 py-3 border border-surface-200 rounded-xl text-surface-900 placeholder:text-surface-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-shadow"
                            disabled={isGrading}
                        />

                        <div className="flex items-center gap-3">
                            <button
                                onClick={submitAnswer}
                                disabled={isGrading || !answer.trim()}
                                className="flex-1 px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isGrading ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                                            <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
                                        </svg>
                                        Grading...
                                    </span>
                                ) : (
                                    'Submit'
                                )}
                            </button>
                            <button
                                onClick={skipQuestion}
                                disabled={isGrading}
                                className="px-6 py-3 text-surface-500 hover:text-surface-700 border border-surface-200 rounded-xl font-medium hover:bg-surface-50 transition-colors disabled:opacity-50"
                            >
                                Skip
                            </button>
                            <button
                                onClick={() => setShowAnswer(!showAnswer)}
                                className="px-4 py-3 text-surface-400 hover:text-surface-600 transition-colors"
                                title="Reveal answer"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                    <circle cx="12" cy="12" r="3" />
                                </svg>
                            </button>
                        </div>

                        {showAnswer && (
                            <div className="space-y-2">
                                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
                                    <span className="font-medium">Answer:</span> {currentQuestion.english}
                                    {currentQuestion.acceptedVariants.length > 0 && (
                                        <span className="text-amber-600 ml-2">
                                            (also: {currentQuestion.acceptedVariants.join(', ')})
                                        </span>
                                    )}
                                </div>

                                {currentQuestion.example && (
                                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-800 flex gap-2">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                        </svg>
                                        <div>
                                            <span className="font-medium">Example:</span>{' '}
                                            <span className="italic">{currentQuestion.example}</span>
                                        </div>
                                    </div>
                                )}
                                {currentQuestion.tips && (
                                    <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-sm text-purple-800 flex gap-2">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 mt-0.5 flex-shrink-0 text-purple-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" />
                                            <line x1="12" y1="16" x2="12" y2="12" />
                                            <line x1="12" y1="8" x2="12.01" y2="8" />
                                        </svg>
                                        <div>
                                            <span className="font-medium">Tip:</span> {currentQuestion.tips}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // FEEDBACK SCREEN
    if (phase === 'feedback' && currentFeedback) {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold text-surface-900">Result</h1>
                    <div className="flex items-center gap-4 text-sm">
                        <span className="text-surface-500">
                            Question {currentIndex + 1}/{session?.totalQuestions}
                        </span>
                        <span className="px-3 py-1 bg-primary-50 text-primary-700 rounded-full font-medium">
                            Score: {runningScore.toFixed(1)}
                        </span>
                    </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-surface-100 rounded-full h-2">
                    <div
                        className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${((currentIndex + 1) / (session?.totalQuestions || 1)) * 100}%` }}
                    />
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-8 max-w-2xl mx-auto space-y-6">
                    <div className="flex items-center justify-between">
                        <VerdictBadge verdict={currentFeedback.verdict} />
                        <ScoreBadge score={currentFeedback.score} />
                    </div>

                    <div className="space-y-4">
                        <div>
                            <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">French prompt</p>
                            <p className="text-lg font-medium text-surface-900">{currentFeedback.promptFrench}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">Your answer</p>
                                <p className={`text-base font-medium ${currentFeedback.score >= 0.7 ? 'text-emerald-700' : currentFeedback.score >= 0.5 ? 'text-amber-700' : 'text-red-700'
                                    }`}>
                                    {currentFeedback.userAnswer || '(no answer)'}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">Expected answer</p>
                                <p className="text-base font-medium text-surface-900">{currentFeedback.expectedEnglish}</p>
                            </div>
                        </div>

                        {currentFeedback.acceptedVariants && currentFeedback.acceptedVariants.length > 0 && (
                            <div>
                                <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">Also accepted</p>
                                <p className="text-sm text-surface-600">{currentFeedback.acceptedVariants.join(', ')}</p>
                            </div>
                        )}

                        <div className="p-3 bg-surface-50 rounded-xl">
                            <p className="text-sm text-surface-600">{currentFeedback.explanation}</p>
                        </div>

                        {/* Show example & tips in feedback */}
                        {currentQuestion && (currentQuestion.example || currentQuestion.tips) && (
                            <div className="space-y-2">
                                {currentQuestion.example && (
                                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-800 flex gap-2">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                        </svg>
                                        <div>
                                            <span className="font-medium">Example:</span>{' '}
                                            <span className="italic">{currentQuestion.example}</span>
                                        </div>
                                    </div>
                                )}
                                {currentQuestion.tips && (
                                    <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-sm text-purple-800 flex gap-2">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 mt-0.5 flex-shrink-0 text-purple-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" />
                                            <line x1="12" y1="16" x2="12" y2="12" />
                                            <line x1="12" y1="8" x2="12.01" y2="8" />
                                        </svg>
                                        <div>
                                            <span className="font-medium">Tip:</span> {currentQuestion.tips}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={nextQuestion}
                        className="w-full px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors"
                    >
                        {currentIndex + 1 >= (session?.totalQuestions || 0)
                            ? 'See Results'
                            : 'Next Question'}
                        <kbd className="ml-2 px-1.5 py-0.5 bg-primary-500 rounded text-xs font-mono">N</kbd>
                    </button>
                </div>
            </div>
        );
    }

    // SUMMARY SCREEN
    if (phase === 'summary') {
        const totalScore = answers.reduce((s, a) => s + a.score, 0);
        const totalQuestions = answers.length;
        const avgPercent = totalQuestions > 0 ? Math.round((totalScore / totalQuestions) * 100) : 0;
        const strongAnswers = answers.filter((a) => a.score >= 0.7).length;
        const wrongAnswers = answers.filter((a) => a.score < 0.5);

        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-surface-900">Session Complete!</h1>

                {/* Score cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-5 text-center">
                        <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">Total Score</p>
                        <p className="text-3xl font-bold text-primary-600">{totalScore.toFixed(1)}</p>
                        <p className="text-sm text-surface-500">/ {totalQuestions}</p>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-5 text-center">
                        <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">Average</p>
                        <p className="text-3xl font-bold text-surface-900">{avgPercent}%</p>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-5 text-center">
                        <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">Strong</p>
                        <p className="text-3xl font-bold text-emerald-600">{strongAnswers}</p>
                        <p className="text-sm text-surface-500">≥ 0.7</p>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-5 text-center relative">
                        <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">Best Record</p>
                        <p className="text-3xl font-bold text-primary-600">{completion?.bestScore ?? avgPercent}%</p>
                        {completion?.isBestScore && (
                            <span className="absolute -top-2 -right-2 px-2 py-0.5 bg-amber-400 text-amber-900 text-[10px] font-bold uppercase rounded-full animate-bounce">
                                New Record!
                            </span>
                        )}
                    </div>
                </div>

                {/* Per-question breakdown */}
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 overflow-hidden">
                    <div className="p-5 border-b border-surface-100">
                        <h2 className="font-semibold text-surface-900">Question Breakdown</h2>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {answers.map((a, i) => (
                            <div key={i} className="px-5 py-3 flex items-center gap-4 hover:bg-surface-50">
                                <span className="text-xs text-surface-400 font-mono w-6">{i + 1}.</span>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-surface-900 truncate">{a.promptFrench}</p>
                                    <p className="text-xs text-surface-500 truncate">
                                        {a.userAnswer || '(skipped)'} → {a.expectedEnglish}
                                    </p>
                                </div>
                                <VerdictBadge verdict={a.verdict} />
                                <ScoreBadge score={a.score} />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap gap-3 justify-center">
                    <button
                        onClick={() => startSession()}
                        disabled={isLoading}
                        className="px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors disabled:opacity-50"
                    >
                        {isLoading ? 'Starting...' : 'Play Again'}
                    </button>
                    {wrongAnswers.length > 0 && (
                        <button
                            onClick={() =>
                                startSession(wrongAnswers.map((a) => a.vocabularyEntryId))
                            }
                            disabled={isLoading}
                            className="px-6 py-3 text-primary-700 border border-primary-200 rounded-xl font-medium hover:bg-primary-50 transition-colors disabled:opacity-50"
                        >
                            Retry Wrong Answers ({wrongAnswers.length})
                        </button>
                    )}
                    <button
                        onClick={() => {
                            setPhase('start');
                            setSession(null);
                        }}
                        className="px-6 py-3 text-surface-500 border border-surface-200 rounded-xl font-medium hover:bg-surface-50 transition-colors"
                    >
                        Back to Start
                    </button>
                </div>
            </div>
        );
    }

    return null;
}
