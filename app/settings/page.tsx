'use client';

import { useState, useEffect } from 'react';

interface Settings {
    id: number;
    sessionSize: number;
    useSemanticGrading: boolean;
    showAcceptedVariants: boolean;
    gradingStrictness: string;
    mistralModel: string;
}

export default function SettingsPage() {
    const [settings, setSettings] = useState<Settings | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState('');

    useEffect(() => {
        fetch('/api/settings')
            .then((r) => r.json())
            .then(setSettings)
            .catch(console.error)
            .finally(() => setIsLoading(false));
    }, []);

    const save = async (updates: Partial<Settings>) => {
        if (!settings) return;
        setIsSaving(true);
        setSaveMessage('');
        try {
            const res = await fetch('/api/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates),
            });
            const data = await res.json();
            setSettings(data);
            setSaveMessage('Settings saved!');
            setTimeout(() => setSaveMessage(''), 2000);
        } catch {
            setSaveMessage('Failed to save');
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading || !settings) {
        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-surface-900">Settings</h1>
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-12 text-center">
                    <div className="animate-pulse text-surface-400">Loading settings...</div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-surface-900">Settings</h1>
                    <p className="text-surface-500 text-sm">Configure your training experience</p>
                </div>
                {saveMessage && (
                    <span className={`text-sm font-medium ${saveMessage.includes('Failed') ? 'text-red-600' : 'text-emerald-600'
                        }`}>
                        {saveMessage}
                    </span>
                )}
            </div>

            {/* Session Settings */}
            <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-6 space-y-6">
                <h2 className="text-base font-semibold text-surface-900">Training Session</h2>

                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-2">
                        Questions per Session
                    </label>
                    <div className="flex items-center gap-3">
                        <input
                            type="range"
                            min="5"
                            max="50"
                            value={settings.sessionSize}
                            onChange={(e) =>
                                setSettings({ ...settings, sessionSize: parseInt(e.target.value) })
                            }
                            className="flex-1 accent-primary-600"
                        />
                        <span className="px-3 py-1 bg-surface-100 rounded-lg text-sm font-medium text-surface-900 min-w-[48px] text-center">
                            {settings.sessionSize}
                        </span>
                    </div>
                    <button
                        onClick={() => save({ sessionSize: settings.sessionSize })}
                        disabled={isSaving}
                        className="mt-2 px-3 py-1 text-xs text-primary-600 hover:text-primary-700 font-medium"
                    >
                        Save
                    </button>
                </div>
            </div>

            {/* Grading Settings */}
            <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-6 space-y-6">
                <h2 className="text-base font-semibold text-surface-900">Grading</h2>

                {/* Semantic grading toggle */}
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-surface-700">Semantic Grading (Mistral AI)</p>
                        <p className="text-xs text-surface-500 mt-0.5">
                            Use AI to evaluate synonyms and near-matches
                        </p>
                    </div>
                    <button
                        onClick={() => {
                            const newValue = !settings.useSemanticGrading;
                            setSettings({ ...settings, useSemanticGrading: newValue });
                            save({ useSemanticGrading: newValue });
                        }}
                        className={`relative w-12 h-7 rounded-full transition-colors ${settings.useSemanticGrading ? 'bg-primary-600' : 'bg-surface-300'
                            }`}
                    >
                        <span
                            className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow transition-transform ${settings.useSemanticGrading ? 'translate-x-5' : ''
                                }`}
                        />
                    </button>
                </div>

                {/* Show variants toggle */}
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-surface-700">Show Accepted Variants</p>
                        <p className="text-xs text-surface-500 mt-0.5">
                            Display accepted variants in feedback after answering
                        </p>
                    </div>
                    <button
                        onClick={() => {
                            const newValue = !settings.showAcceptedVariants;
                            setSettings({ ...settings, showAcceptedVariants: newValue });
                            save({ showAcceptedVariants: newValue });
                        }}
                        className={`relative w-12 h-7 rounded-full transition-colors ${settings.showAcceptedVariants ? 'bg-primary-600' : 'bg-surface-300'
                            }`}
                    >
                        <span
                            className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow transition-transform ${settings.showAcceptedVariants ? 'translate-x-5' : ''
                                }`}
                        />
                    </button>
                </div>

                {/* Strictness */}
                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-2">
                        Grading Strictness
                    </label>
                    <div className="flex gap-2">
                        {(['strict', 'balanced', 'lenient'] as const).map((level) => (
                            <button
                                key={level}
                                onClick={() => {
                                    setSettings({ ...settings, gradingStrictness: level });
                                    save({ gradingStrictness: level });
                                }}
                                className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-medium capitalize transition-colors ${settings.gradingStrictness === level
                                        ? 'bg-primary-600 text-white shadow-sm'
                                        : 'text-surface-600 border border-surface-200 hover:bg-surface-50'
                                    }`}
                            >
                                {level}
                            </button>
                        ))}
                    </div>
                    <p className="text-xs text-surface-500 mt-2">
                        {settings.gradingStrictness === 'strict' &&
                            'Only near-exact matches get high scores. Synonyms capped at 0.7.'}
                        {settings.gradingStrictness === 'balanced' &&
                            'Fair scoring. Exact = 1.0, synonyms = 0.7, partial = 0.5.'}
                        {settings.gradingStrictness === 'lenient' &&
                            'Generous scoring. Reasonable synonyms accepted more freely.'}
                    </p>
                </div>
            </div>

            {/* Model Settings */}
            <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-6 space-y-4">
                <h2 className="text-base font-semibold text-surface-900">Mistral AI Configuration</h2>

                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">Model</label>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={settings.mistralModel}
                            onChange={(e) =>
                                setSettings({ ...settings, mistralModel: e.target.value })
                            }
                            className="flex-1 px-3 py-2 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                        <button
                            onClick={() => save({ mistralModel: settings.mistralModel })}
                            disabled={isSaving}
                            className="px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors"
                        >
                            Save
                        </button>
                    </div>
                    <p className="text-xs text-surface-500 mt-1">
                        e.g., mistral-small-latest, mistral-medium-latest, mistral-large-latest
                    </p>
                </div>

                <div className="p-3 bg-surface-50 rounded-xl">
                    <p className="text-xs text-surface-500">
                        <span className="font-medium text-surface-700">API key status:</span>{' '}
                        Configured via .env file (server-side only)
                    </p>
                </div>
            </div>
        </div>
    );
}
