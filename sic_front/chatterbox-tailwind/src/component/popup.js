import React from 'react';

const ViewerPopup = ({ viewers, onClose }) => {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn"
            onClick={onClose}
        >
            <div
                className="w-full max-w-xs animate-popIn rounded-xl border border-ink-700 bg-ink-900 p-5 shadow-glow"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="mb-3 flex items-center justify-between">
                    <h4 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-300">
                        Seen by
                    </h4>
                    <button
                        onClick={onClose}
                        className="rounded-md px-1.5 text-slate-500 transition hover:bg-ink-800 hover:text-slate-200"
                        aria-label="Close"
                    >
                        ✕
                    </button>
                </div>
                <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {viewers.map((viewer) => (
                        <li
                            key={viewer.id}
                            className="rounded-md px-2 py-1.5 text-sm text-slate-200 hover:bg-ink-800"
                        >
                            {viewer.username}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
};

export default ViewerPopup;
