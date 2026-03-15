'use client';

import { useState, useEffect, useCallback } from 'react';

interface VocabularyEntry {
    id: number;
    french: string;
    english: string;
    acceptedVariants: string[];
    notes: string | null;
    example: string | null;
    tips: string | null;
    createdAt: string;
    updatedAt: string;
}

interface ParsedImportEntry {
    french: string;
    english: string;
    flipped: boolean;
}

export default function LibraryPage() {
    const [entries, setEntries] = useState<VocabularyEntry[]>([]);
    const [search, setSearch] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);
    const [editingEntry, setEditingEntry] = useState<VocabularyEntry | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

    // Form state
    const [formFrench, setFormFrench] = useState('');
    const [formEnglish, setFormEnglish] = useState('');
    const [formVariants, setFormVariants] = useState('');
    const [formNotes, setFormNotes] = useState('');
    const [formExample, setFormExample] = useState('');
    const [formTips, setFormTips] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    // Bulk import state
    const [bulkText, setBulkText] = useState('');
    const [parsedEntries, setParsedEntries] = useState<ParsedImportEntry[]>([]);
    const [showPreview, setShowPreview] = useState(false);
    const [isImporting, setIsImporting] = useState(false);

    const fetchEntries = useCallback(async () => {
        try {
            const res = await fetch(`/api/vocabulary?search=${encodeURIComponent(search)}`);
            const data = await res.json();
            setEntries(data);
        } catch (err) {
            console.error('Failed to fetch entries:', err);
        } finally {
            setIsLoading(false);
        }
    }, [search]);

    useEffect(() => {
        fetchEntries();
    }, [fetchEntries]);

    const resetForm = () => {
        setFormFrench('');
        setFormEnglish('');
        setFormVariants('');
        setFormNotes('');
        setFormExample('');
        setFormTips('');
        setEditingEntry(null);
    };

    const openEdit = (entry: VocabularyEntry) => {
        setFormFrench(entry.french);
        setFormEnglish(entry.english);
        setFormVariants(entry.acceptedVariants.join(', '));
        setFormNotes(entry.notes || '');
        setFormExample(entry.example || '');
        setFormTips(entry.tips || '');
        setEditingEntry(entry);
        setShowAddModal(true);
    };

    const saveEntry = async () => {
        setIsSaving(true);
        try {
            const payload = {
                french: formFrench.trim(),
                english: formEnglish.trim(),
                acceptedVariants: formVariants
                    .split(',')
                    .map((v) => v.trim())
                    .filter(Boolean),
                notes: formNotes.trim() || null,
                example: formExample.trim() || null,
                tips: formTips.trim() || null,
            };

            if (editingEntry) {
                await fetch(`/api/vocabulary/${editingEntry.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
            } else {
                await fetch('/api/vocabulary', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
            }

            setShowAddModal(false);
            resetForm();
            fetchEntries();
        } catch (err) {
            console.error('Save failed:', err);
            alert('Failed to save entry');
        } finally {
            setIsSaving(false);
        }
    };

    const deleteEntry = async (id: number) => {
        try {
            await fetch(`/api/vocabulary/${id}`, { method: 'DELETE' });
            setDeleteConfirm(null);
            fetchEntries();
        } catch (err) {
            console.error('Delete failed:', err);
        }
    };

    // Parse bulk import text
    const parseBulkText = () => {
        const lines = bulkText.split('\n').filter((l) => l.trim());
        const parsed: ParsedImportEntry[] = [];

        for (const line of lines) {
            const separators = [' : ', ': ', ' :', ':'];
            let left = '';
            let right = '';
            let found = false;

            for (const sep of separators) {
                const idx = line.indexOf(sep);
                if (idx > 0) {
                    left = line.substring(0, idx).trim();
                    right = line.substring(idx + sep.length).trim();
                    found = true;
                    break;
                }
            }

            if (found && left && right) {
                parsed.push({ french: left, english: right, flipped: false });
            }
        }

        setParsedEntries(parsed);
        setShowPreview(true);
    };

    const flipEntry = (index: number) => {
        setParsedEntries((prev) =>
            prev.map((e, i) =>
                i === index
                    ? { french: e.english, english: e.french, flipped: !e.flipped }
                    : e
            )
        );
    };

    const importParsed = async () => {
        setIsImporting(true);
        try {
            const payload = {
                entries: parsedEntries.map((e) => ({
                    french: e.french,
                    english: e.english,
                    acceptedVariants: [],
                })),
            };

            const res = await fetch('/api/vocabulary/bulk-import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const result = await res.json();
            alert(`Imported ${result.created} entries (${result.skipped} skipped as duplicates)`);
            setBulkText('');
            setParsedEntries([]);
            setShowPreview(false);
            setShowBulkModal(false);
            fetchEntries();
        } catch {
            alert('Import failed');
        } finally {
            setIsImporting(false);
        }
    };

    // Export/Import JSON
    const exportLibrary = async () => {
        try {
            const res = await fetch('/api/vocabulary/export');
            const data = await res.json();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'vocabulary-library.json';
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            alert('Export failed');
        }
    };

    const importJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            const res = await fetch('/api/vocabulary/import-json', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });
            const result = await res.json();
            alert(`Imported ${result.created} entries (${result.skipped} skipped)`);
            fetchEntries();
        } catch {
            alert('Import failed — check JSON format');
        }
        e.target.value = '';
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-surface-900">Library</h1>
                    <p className="text-surface-500 text-sm">{entries.length} entries</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={() => { resetForm(); setShowAddModal(true); }}
                        className="px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 transition-colors"
                    >
                        + Add Entry
                    </button>
                    <button
                        onClick={() => setShowBulkModal(true)}
                        className="px-4 py-2 text-primary-700 border border-primary-200 rounded-xl text-sm font-medium hover:bg-primary-50 transition-colors"
                    >
                        Bulk Import
                    </button>
                    <button
                        onClick={exportLibrary}
                        className="px-4 py-2 text-surface-600 border border-surface-200 rounded-xl text-sm font-medium hover:bg-surface-50 transition-colors"
                    >
                        Export JSON
                    </button>
                    <label className="px-4 py-2 text-surface-600 border border-surface-200 rounded-xl text-sm font-medium hover:bg-surface-50 transition-colors cursor-pointer">
                        Import JSON
                        <input type="file" accept=".json" onChange={importJson} className="hidden" />
                    </label>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <svg xmlns="http://www.w3.org/2000/svg" className="absolute left-3.5 top-3 w-4 h-4 text-surface-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search entries..."
                    className="w-full pl-10 pr-4 py-2.5 border border-surface-200 rounded-xl text-sm text-surface-900 placeholder:text-surface-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
                />
            </div>

            {/* Table */}
            {isLoading ? (
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-12 text-center">
                    <div className="animate-pulse text-surface-400">Loading entries...</div>
                </div>
            ) : entries.length === 0 ? (
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 p-12 text-center">
                    <div className="w-16 h-16 bg-surface-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-surface-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                        </svg>
                    </div>
                    <h3 className="font-semibold text-surface-900 mb-1">No entries yet</h3>
                    <p className="text-sm text-surface-500 mb-4">Add your first word or use bulk import.</p>
                    <button
                        onClick={() => { resetForm(); setShowAddModal(true); }}
                        className="px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 transition-colors"
                    >
                        + Add First Entry
                    </button>
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-surface-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-surface-100 bg-surface-50/50">
                                    <th className="text-left px-5 py-3 text-xs font-medium text-surface-500 uppercase tracking-wider">French</th>
                                    <th className="text-left px-5 py-3 text-xs font-medium text-surface-500 uppercase tracking-wider">English</th>
                                    <th className="text-left px-5 py-3 text-xs font-medium text-surface-500 uppercase tracking-wider hidden md:table-cell">Variants</th>
                                    <th className="text-left px-5 py-3 text-xs font-medium text-surface-500 uppercase tracking-wider hidden lg:table-cell">Example</th>
                                    <th className="text-left px-5 py-3 text-xs font-medium text-surface-500 uppercase tracking-wider hidden lg:table-cell">Tips</th>
                                    <th className="text-right px-5 py-3 text-xs font-medium text-surface-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-surface-100">
                                {entries.map((entry) => (
                                    <tr key={entry.id} className="hover:bg-surface-50 transition-colors">
                                        <td className="px-5 py-3">
                                            <p className="text-sm font-medium text-surface-900">{entry.french}</p>
                                        </td>
                                        <td className="px-5 py-3">
                                            <p className="text-sm text-surface-700">{entry.english}</p>
                                        </td>
                                        <td className="px-5 py-3 hidden md:table-cell">
                                            <div className="flex flex-wrap gap-1">
                                                {entry.acceptedVariants.map((v, i) => (
                                                    <span key={i} className="px-2 py-0.5 bg-surface-100 text-surface-600 rounded text-xs">
                                                        {v}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="px-5 py-3 hidden lg:table-cell">
                                            {entry.example && (
                                                <p className="text-xs text-surface-500 italic leading-relaxed max-w-[200px] truncate" title={entry.example}>
                                                    {entry.example}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-5 py-3 hidden lg:table-cell">
                                            {entry.tips && (
                                                <p className="text-xs text-surface-500 leading-relaxed max-w-[200px] truncate" title={entry.tips}>
                                                    {entry.tips}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-5 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button
                                                    onClick={() => openEdit(entry)}
                                                    className="p-1.5 text-surface-400 hover:text-primary-600 rounded-lg hover:bg-primary-50 transition-colors"
                                                    title="Edit"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                                    </svg>
                                                </button>
                                                {deleteConfirm === entry.id ? (
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            onClick={() => deleteEntry(entry.id)}
                                                            className="px-2 py-1 bg-red-500 text-white rounded text-xs font-medium hover:bg-red-600"
                                                        >
                                                            Delete
                                                        </button>
                                                        <button
                                                            onClick={() => setDeleteConfirm(null)}
                                                            className="px-2 py-1 text-surface-500 text-xs font-medium hover:text-surface-700"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => setDeleteConfirm(entry.id)}
                                                        className="p-1.5 text-surface-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                                                        title="Delete"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="3 6 5 6 21 6" />
                                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                                        </svg>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Add/Edit Modal */}
            {showAddModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/30" onClick={() => { setShowAddModal(false); resetForm(); }} />
                    <div className="relative bg-white rounded-2xl shadow-xl border border-surface-200 w-full max-w-lg p-6 space-y-5">
                        <h2 className="text-lg font-semibold text-surface-900">
                            {editingEntry ? 'Edit Entry' : 'Add New Entry'}
                        </h2>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-surface-700 mb-1">French</label>
                                <input
                                    type="text"
                                    value={formFrench}
                                    onChange={(e) => setFormFrench(e.target.value)}
                                    className="w-full px-3 py-2 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="e.g., de manière constante"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-surface-700 mb-1">English</label>
                                <input
                                    type="text"
                                    value={formEnglish}
                                    onChange={(e) => setFormEnglish(e.target.value)}
                                    className="w-full px-3 py-2 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="e.g., steadily"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-surface-700 mb-1">Accepted Variants (comma-separated)</label>
                                <input
                                    type="text"
                                    value={formVariants}
                                    onChange={(e) => setFormVariants(e.target.value)}
                                    className="w-full px-3 py-2 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="e.g., consistently, continuously"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-surface-700 mb-1">Example Sentence (optional)</label>
                                <input
                                    type="text"
                                    value={formExample}
                                    onChange={(e) => setFormExample(e.target.value)}
                                    className="w-full px-3 py-2 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="e.g., The company has been growing steadily."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-surface-700 mb-1">Tips (optional)</label>
                                <input
                                    type="text"
                                    value={formTips}
                                    onChange={(e) => setFormTips(e.target.value)}
                                    className="w-full px-3 py-2 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="e.g., Think of 'constant' → steadily"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-surface-700 mb-1">Notes (optional)</label>
                                <textarea
                                    value={formNotes}
                                    onChange={(e) => setFormNotes(e.target.value)}
                                    className="w-full px-3 py-2 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                                    rows={2}
                                    placeholder="Any context or notes..."
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => { setShowAddModal(false); resetForm(); }}
                                className="px-4 py-2 text-surface-600 border border-surface-200 rounded-xl text-sm font-medium hover:bg-surface-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={saveEntry}
                                disabled={isSaving || !formFrench.trim() || !formEnglish.trim()}
                                className="px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors"
                            >
                                {isSaving ? 'Saving...' : editingEntry ? 'Update' : 'Add Entry'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Import Modal */}
            {showBulkModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/30" onClick={() => { setShowBulkModal(false); setBulkText(''); setParsedEntries([]); setShowPreview(false); }} />
                    <div className="relative bg-white rounded-2xl shadow-xl border border-surface-200 w-full max-w-2xl p-6 space-y-5 max-h-[80vh] overflow-auto">
                        <h2 className="text-lg font-semibold text-surface-900">Bulk Import</h2>

                        {!showPreview ? (
                            <>
                                <p className="text-sm text-surface-500">Paste your word pairs, one per line. Format: <code className="px-1.5 py-0.5 bg-surface-100 rounded text-xs">french : english</code></p>
                                <textarea
                                    value={bulkText}
                                    onChange={(e) => setBulkText(e.target.value)}
                                    className="w-full px-3 py-2 border border-surface-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                                    rows={10}
                                    placeholder={`alimenter : bootstrap\nsous traiter : outsource\nraffiner : refine`}
                                />
                                <div className="flex justify-end gap-3">
                                    <button
                                        onClick={() => { setShowBulkModal(false); setBulkText(''); }}
                                        className="px-4 py-2 text-surface-600 border border-surface-200 rounded-xl text-sm font-medium hover:bg-surface-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={parseBulkText}
                                        disabled={!bulkText.trim()}
                                        className="px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors"
                                    >
                                        Parse & Preview
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="text-sm text-surface-500">
                                    {parsedEntries.length} entries parsed. Review below. Click the flip button (⇄) if the direction is reversed.
                                </p>
                                <div className="border border-surface-200 rounded-xl overflow-hidden">
                                    <table className="w-full">
                                        <thead>
                                            <tr className="border-b border-surface-100 bg-surface-50/50">
                                                <th className="text-left px-4 py-2 text-xs font-medium text-surface-500">French</th>
                                                <th className="text-left px-4 py-2 text-xs font-medium text-surface-500">English</th>
                                                <th className="px-4 py-2 text-xs font-medium text-surface-500 w-12">Flip</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-surface-100">
                                            {parsedEntries.map((entry, i) => (
                                                <tr key={i} className={entry.flipped ? 'bg-amber-50' : ''}>
                                                    <td className="px-4 py-2 text-sm">{entry.french}</td>
                                                    <td className="px-4 py-2 text-sm">{entry.english}</td>
                                                    <td className="px-4 py-2 text-center">
                                                        <button
                                                            onClick={() => flipEntry(i)}
                                                            className="p-1 text-surface-400 hover:text-primary-600 transition-colors"
                                                            title="Flip direction"
                                                        >
                                                            ⇄
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="flex justify-end gap-3">
                                    <button
                                        onClick={() => { setShowPreview(false); }}
                                        className="px-4 py-2 text-surface-600 border border-surface-200 rounded-xl text-sm font-medium hover:bg-surface-50"
                                    >
                                        Back
                                    </button>
                                    <button
                                        onClick={importParsed}
                                        disabled={isImporting || parsedEntries.length === 0}
                                        className="px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors"
                                    >
                                        {isImporting ? 'Importing...' : `Import ${parsedEntries.length} Entries`}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
