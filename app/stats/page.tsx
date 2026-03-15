'use client';

import { useState, useEffect } from 'react';

interface SessionSummary {
    id: number;
    startedAt: string;
    completedAt: string | null;
    totalQuestions: number;
    totalScore: number;
    percentage: number;
}

interface WordStat {
    id: number;
    french: string;
    english: string;
    attempts: number;
    totalScore: number;
    failCount: number;
    averageScore: number;
    lastSeen: string;
}

interface StatsData {
    totalSessions: number;
    bestScore: number;
    averageScore: number;
    recentSessions: SessionSummary[];
    wordStats: WordStat[];
    hardestWords: WordStat[];
    easiestWords: WordStat[];
}

function StatCard({ label, value, suffix, color }: { label: string; value: string | number; suffix?: string; color?: string }) {
    return (
        <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-5">
            <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mb-1">{label}</p>
            <p className={`text-3xl font-bold ${color || 'text-surface-900'}`}>
                {value}
                {suffix && <span className="text-base font-normal text-surface-400 ml-1">{suffix}</span>}
            </p>
        </div>
    );
}

function ScoreBar({ score }: { score: number }) {
    const pct = Math.round(score * 100);
    const color = pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
    return (
        <div className="flex items-center gap-2">
            <div className="flex-1 bg-surface-100 rounded-full h-2 max-w-[80px]">
                <div className={`${color} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-xs text-surface-500 w-8 text-right">{pct}%</span>
        </div>
    );
}

export default function StatsPage() {
    const [stats, setStats] = useState<StatsData | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        fetch('/api/stats')
            .then((r) => r.json())
            .then(setStats)
            .catch(console.error)
            .finally(() => setIsLoading(false));
    }, []);

    if (isLoading) {
        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-surface-900">Statistics</h1>
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-12 text-center">
                    <div className="animate-pulse text-surface-400">Loading stats...</div>
                </div>
            </div>
        );
    }

    if (!stats || stats.totalSessions === 0) {
        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-surface-900">Statistics</h1>
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-12 text-center">
                    <div className="w-16 h-16 bg-surface-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-surface-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="20" x2="18" y2="10" />
                            <line x1="12" y1="20" x2="12" y2="4" />
                            <line x1="6" y1="20" x2="6" y2="14" />
                        </svg>
                    </div>
                    <h3 className="font-semibold text-surface-900 mb-1">No stats yet</h3>
                    <p className="text-sm text-surface-500">Complete a training session to see your stats.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-surface-900">Statistics</h1>
                <p className="text-surface-500 text-sm">Your training performance at a glance</p>
            </div>

            {/* Stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Sessions Played" value={stats.totalSessions} color="text-primary-600" />
                <StatCard label="Best Score" value={stats.bestScore} suffix="%" color="text-emerald-600" />
                <StatCard label="Average Score" value={stats.averageScore} suffix="%" />
                <StatCard
                    label="Strong Words"
                    value={stats.wordStats.filter((w) => w.averageScore >= 0.7).length}
                    suffix={`/ ${stats.wordStats.length}`}
                    color="text-emerald-600"
                />
            </div>

            {/* Recent sessions */}
            <div className="bg-white rounded-2xl shadow-sm border border-surface-200 overflow-hidden">
                <div className="p-5 border-b border-surface-100">
                    <h2 className="font-semibold text-surface-900">Recent Sessions</h2>
                </div>
                <div className="divide-y divide-surface-100">
                    {stats.recentSessions.map((session) => (
                        <div key={session.id} className="px-5 py-3 flex items-center justify-between hover:bg-surface-50">
                            <div>
                                <p className="text-sm font-medium text-surface-900">
                                    Session #{session.id}
                                </p>
                                <p className="text-xs text-surface-500">
                                    {new Date(session.startedAt).toLocaleDateString()} · {session.totalQuestions} questions
                                </p>
                            </div>
                            <div className="text-right">
                                <p className={`text-lg font-bold ${session.percentage >= 70
                                        ? 'text-emerald-600'
                                        : session.percentage >= 50
                                            ? 'text-amber-600'
                                            : 'text-red-600'
                                    }`}>
                                    {session.percentage}%
                                </p>
                                <p className="text-xs text-surface-500">{session.totalScore.toFixed(1)} / {session.totalQuestions}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Per-word performance table */}
            {stats.wordStats.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 overflow-hidden">
                    <div className="p-5 border-b border-surface-100">
                        <h2 className="font-semibold text-surface-900">Word Performance</h2>
                        <p className="text-xs text-surface-500 mt-0.5">Sorted by average score (hardest first)</p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-surface-100 bg-surface-50/50">
                                    <th className="text-left px-5 py-2.5 text-xs font-medium text-surface-500 uppercase tracking-wider">French</th>
                                    <th className="text-left px-5 py-2.5 text-xs font-medium text-surface-500 uppercase tracking-wider">English</th>
                                    <th className="text-center px-5 py-2.5 text-xs font-medium text-surface-500 uppercase tracking-wider">Attempts</th>
                                    <th className="text-center px-5 py-2.5 text-xs font-medium text-surface-500 uppercase tracking-wider">Avg Score</th>
                                    <th className="text-center px-5 py-2.5 text-xs font-medium text-surface-500 uppercase tracking-wider">Fails</th>
                                    <th className="text-left px-5 py-2.5 text-xs font-medium text-surface-500 uppercase tracking-wider">Last Seen</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-surface-100">
                                {stats.wordStats.map((word) => (
                                    <tr key={word.id} className="hover:bg-surface-50">
                                        <td className="px-5 py-2.5 text-sm font-medium text-surface-900">{word.french}</td>
                                        <td className="px-5 py-2.5 text-sm text-surface-700">{word.english}</td>
                                        <td className="px-5 py-2.5 text-sm text-center text-surface-600">{word.attempts}</td>
                                        <td className="px-5 py-2.5"><ScoreBar score={word.averageScore} /></td>
                                        <td className="px-5 py-2.5 text-sm text-center">
                                            {word.failCount > 0 ? (
                                                <span className="text-red-600 font-medium">{word.failCount}</span>
                                            ) : (
                                                <span className="text-surface-400">0</span>
                                            )}
                                        </td>
                                        <td className="px-5 py-2.5 text-xs text-surface-500">
                                            {new Date(word.lastSeen).toLocaleDateString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
