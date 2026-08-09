import React, { useEffect, useState } from 'react';
import api from './api';
import Avatar from './avatar';
import { fileToResizedDataUrl } from '../imageUtils';

const Profile = ({ userId, currentUserId, onClose, onProfileUpdated }) => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const [displayName, setDisplayName] = useState('');
    const [bio, setBio] = useState('');
    const [avatar, setAvatar] = useState('');

    const isOwnProfile = userId === currentUserId;

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError('');

        api.get(`/user/id/${userId}`)
            .then((response) => {
                if (cancelled) return;
                setProfile(response.data);
                setDisplayName(response.data.displayName || '');
                setBio(response.data.bio || '');
                setAvatar(response.data.avatar || '');
            })
            .catch(() => {
                if (!cancelled) setError('Could not load this profile.');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [userId]);

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const dataUrl = await fileToResizedDataUrl(file, 256, 0.85);
            setAvatar(dataUrl);
        } catch (err) {
            setError('Could not read that image - try a different file.');
        }
    };

    const handleSave = async () => {
        setSaving(true);
        setError('');
        try {
            const response = await api.put(`/user/${userId}/profile`, {
                displayName,
                bio,
                avatar,
            });
            setProfile(response.data);
            onProfileUpdated?.(response.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Could not save your profile.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn"
            onClick={onClose}
        >
            <div
                className="w-full max-w-sm animate-popIn rounded-2xl border border-ink-700 bg-ink-900 p-6 shadow-glow"
                onClick={(e) => e.stopPropagation()}
            >
                {loading ? (
                    <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
                ) : !profile ? (
                    <>
                        <p className="py-6 text-center text-sm text-rose-400">{error || 'Profile not found.'}</p>
                        <div className="flex justify-end">
                            <button className="btn-ghost" onClick={onClose}>
                                Close
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="mb-5 flex flex-col items-center">
                            <div className="relative">
                                <Avatar user={{ username: profile.username, displayName, avatar }} size="lg" />
                                {isOwnProfile && (
                                    <label className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-ink-600 bg-ink-800 text-xs text-teal-400 transition hover:bg-ink-700">
                                        ✎
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleAvatarChange}
                                        />
                                    </label>
                                )}
                            </div>
                            <p className="mt-3 text-xs text-slate-500">@{profile.username}</p>
                        </div>

                        {isOwnProfile ? (
                            <>
                                <label className="field-label">Display name</label>
                                <input
                                    type="text"
                                    className="input-field mb-4"
                                    value={displayName}
                                    onChange={(e) => setDisplayName(e.target.value)}
                                    placeholder={profile.username}
                                    maxLength={150}
                                />

                                <label className="field-label">Bio</label>
                                <textarea
                                    className="input-field mb-4 min-h-[80px] resize-none"
                                    value={bio}
                                    onChange={(e) => setBio(e.target.value)}
                                    placeholder="Say something about yourself…"
                                    maxLength={500}
                                />

                                {error && <p className="mb-3 text-xs text-rose-400">{error}</p>}

                                <div className="flex justify-end gap-2">
                                    <button className="btn-ghost" onClick={onClose}>
                                        Close
                                    </button>
                                    <button className="btn-primary" onClick={handleSave} disabled={saving}>
                                        {saving ? 'Saving…' : 'Save changes'}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <h3 className="mb-1 text-center font-display text-lg font-semibold text-slate-100">
                                    {profile.displayName || profile.username}
                                </h3>
                                <p className="mb-5 whitespace-pre-wrap text-center text-sm text-slate-400">
                                    {profile.bio || 'No bio yet.'}
                                </p>
                                <div className="flex justify-end">
                                    <button className="btn-ghost" onClick={onClose}>
                                        Close
                                    </button>
                                </div>
                            </>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default Profile;