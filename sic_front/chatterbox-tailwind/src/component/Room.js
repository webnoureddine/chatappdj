import React, { useState, useEffect } from 'react';
import api from './api';
import ChatRoom from './ChatRoom';
import Avatar from './avatar';
import Profile from './Profile';

// How often to refresh the online-count badges in the sidebar.
const PRESENCE_POLL_MS = 8000;
// How often to refresh the room list itself, so rooms someone else
// created/edited/deleted show up without a manual page refresh.
const ROOM_LIST_POLL_MS = 6000;

const ChatRoomSelector = () => {
    const [currentUser, setCurrentUser] = useState(null);
    const [chatRooms, setChatRooms] = useState([]);
    const [roomsLoaded, setRoomsLoaded] = useState(false);
    const [selectedRoom, setSelectedRoom] = useState(null);
    const [showCreateRoomForm, setShowCreateRoomForm] = useState(false);
    const [newRoomLabel, setNewRoomLabel] = useState('');
    const [newRoomPrivacy, setNewRoomPrivacy] = useState('public');
    const [isEditing, setIsEditing] = useState(false);
    const [editedRoomId, setEditedRoomId] = useState(null);
    const [openMenuRoomId, setOpenMenuRoomId] = useState(null);
    const [onlineCounts, setOnlineCounts] = useState({});
    const [joinError, setJoinError] = useState('');

    const [allUsers, setAllUsers] = useState([]);
    const [inviteSelection, setInviteSelection] = useState([]);
    const [invitingRoom, setInvitingRoom] = useState(null); // room being invited-to from the sidebar menu
    const [viewingProfileUserId, setViewingProfileUserId] = useState(null);

    const handleProfileUpdated = (updatedUser) => {
        setCurrentUser((prev) => {
            const merged = { ...prev, ...updatedUser };
            localStorage.setItem('currentUser', JSON.stringify(merged));
            return merged;
        });
    };

    useEffect(() => {
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            setCurrentUser(parsed);
            // Refresh from the backend too, in case the display name/bio/
            // avatar were edited from another tab or device since login.
            api
                .get(`/user/id/${parsed.id}`)
                .then((response) => handleProfileUpdated(response.data))
                .catch(() => {});
        }
    }, []);

    const fetchChatRooms = async (userId) => {
        try {
            const response = await api.get('/api/v1/rooms', { params: userId ? { userId } : {} });
            setChatRooms(response.data);
            setRoomsLoaded(true);
        } catch (error) {
            console.error('Error fetching chat rooms:', error);
        }
    };

    useEffect(() => {
        const storedRoom = localStorage.getItem('selectedRoom');
        if (storedRoom) {
            setSelectedRoom(JSON.parse(storedRoom));
        }
    }, []);

    // Room list depends on knowing who's asking (private rooms are filtered
    // server-side), so wait until currentUser is loaded before fetching.
    // Polled so rooms created/edited/deleted by anyone else show up here
    // without needing a manual page refresh.
    useEffect(() => {
        if (!currentUser?.id) return undefined;

        fetchChatRooms(currentUser.id);
        api.get('/user').then((res) => setAllUsers(res.data)).catch(() => {});

        const interval = setInterval(() => fetchChatRooms(currentUser.id), ROOM_LIST_POLL_MS);
        return () => clearInterval(interval);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentUser?.id]);

    // If the room the user currently has open gets deleted or renamed by
    // someone else, catch that on the next room-list refresh instead of
    // leaving them in a stale/dead room until they reload the page.
    useEffect(() => {
        if (!roomsLoaded || !selectedRoom) return;

        const stillExists = chatRooms.find((r) => r.id === selectedRoom.id);
        if (!stillExists) {
            setSelectedRoom(null);
            setJoinError('That room was deleted or is no longer available.');
        } else if (stillExists.label !== selectedRoom.label || stillExists.private !== selectedRoom.private) {
            setSelectedRoom(stillExists);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatRooms, roomsLoaded]);

    // Poll how many people are online in each room, for the sidebar badges.
    useEffect(() => {
        const fetchOnlineCounts = async () => {
            try {
                const response = await api.get('/presence/rooms');
                const counts = {};
                response.data.forEach((entry) => {
                    counts[entry.roomId] = entry.count;
                });
                setOnlineCounts(counts);
            } catch (error) {
                console.error('Error fetching room presence:', error);
            }
        };

        fetchOnlineCounts();
        const interval = setInterval(fetchOnlineCounts, PRESENCE_POLL_MS);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (selectedRoom) {
            localStorage.setItem('selectedRoom', JSON.stringify(selectedRoom));
        } else {
            localStorage.removeItem('selectedRoom');
        }
    }, [selectedRoom]);

    const markUserAsInactive = async (roomId) => {
        try {
            await api.put(`/join/${currentUser.id}/${roomId}`, {});
        } catch (error) {
            console.error('Error marking user as inactive:', error);
        }
    };

    const handleJoinRoom = async (room) => {
        setJoinError('');
        if (selectedRoom) {
            await markUserAsInactive(selectedRoom.id);
        }

        try {
            const joinResponse = await api.post('/join', {
                userId: currentUser.id,
                roomId: room.id,
            });

            if (joinResponse.status === 200) {
                setSelectedRoom(room);
                localStorage.setItem('room', JSON.stringify(room));
            } else {
                console.error('Failed to join the room');
            }
        } catch (error) {
            if (error.response?.status === 403) {
                setJoinError(error.response.data?.message || "This room is private - you'll need an invite.");
            } else {
                console.error('Error joining room:', error);
            }
        }
    };

    const handleLeave = async () => {
        setSelectedRoom(null);
        if (selectedRoom) {
            await markUserAsInactive(selectedRoom.id);
        }
    };

    const handleLogout = async () => {
        if (selectedRoom) {
            await markUserAsInactive(selectedRoom.id);
        }
        setSelectedRoom(null);
        localStorage.removeItem('currentUser');
        localStorage.removeItem('token');
        window.location.reload();
    };

    const inviteUsersToRoom = async (roomId, userIds) => {
        for (const userId of userIds) {
            try {
                await api.post(`/api/v1/rooms/${roomId}/invite`, {
                    inviterId: currentUser.id,
                    userId,
                });
            } catch (error) {
                console.error('Error inviting user:', userId, error);
            }
        }
    };

    const handleCreateRoom = async () => {
        try {
            const createRoomResponse = await api.post('/api/v1/rooms/create', {
                label: newRoomLabel,
                createdBy: { id: currentUser.id, username: currentUser.username },
                private: newRoomPrivacy === 'private',
            });
            if (createRoomResponse.status === 201) {
                const newRoom = createRoomResponse.data;
                if (newRoomPrivacy === 'private' && inviteSelection.length > 0) {
                    await inviteUsersToRoom(newRoom.id, inviteSelection);
                }
                setChatRooms([...chatRooms, newRoom]);
                setShowCreateRoomForm(false);
                setNewRoomLabel('');
                setNewRoomPrivacy('public');
                setInviteSelection([]);
            }
        } catch (error) {
            console.error('Error creating room:', error);
        }
    };

    const handleEditRoom = (room) => {
        setIsEditing(true);
        setEditedRoomId(room.id);
        setNewRoomLabel(room.label);
        setNewRoomPrivacy(room.private ? 'private' : 'public');
        setShowCreateRoomForm(true);
        setOpenMenuRoomId(null);
    };

    const handleSaveEditedRoom = async () => {
        try {
            const editRoomResponse = await api.put(`/api/v1/rooms/${editedRoomId}`, {
                label: newRoomLabel,
                createdBy: { id: currentUser.id, username: currentUser.username },
                private: newRoomPrivacy === 'private',
            });
            if (editRoomResponse.status === 200) {
                const updatedRooms = chatRooms.map((room) =>
                    room.id === editedRoomId ? editRoomResponse.data : room
                );
                setChatRooms(updatedRooms);
                setShowCreateRoomForm(false);
                setIsEditing(false);
                setNewRoomLabel('');
                setNewRoomPrivacy('public');
            }
        } catch (error) {
            console.error('Error editing room:', error);
        }
    };

    const handleDeleteRoom = async (roomId) => {
        try {
            await api.delete(`/api/v1/rooms/${roomId}`);
            setChatRooms(chatRooms.filter((room) => room.id !== roomId));
            setOpenMenuRoomId(null);
        } catch (error) {
            console.error('Error deleting room:', error);
        }
    };

    const toggleInviteSelection = (userId) => {
        setInviteSelection((prev) =>
            prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
        );
    };

    const openInviteForRoom = (room) => {
        setInvitingRoom(room);
        setInviteSelection([]);
        setOpenMenuRoomId(null);
    };

    const handleSendInvites = async () => {
        if (invitingRoom && inviteSelection.length > 0) {
            await inviteUsersToRoom(invitingRoom.id, inviteSelection);
        }
        setInvitingRoom(null);
        setInviteSelection([]);
    };

    const invitableUsers = allUsers.filter((u) => u.id !== currentUser?.id);

    return (
        <div className="flex h-screen bg-ink-950">
            {/* Sidebar */}
            <aside className="flex w-80 shrink-0 flex-col border-r border-ink-700 bg-ink-900/60">
                <div className="flex items-center justify-between border-b border-ink-700 px-5 py-4">
                    <button
                        className="flex items-center gap-2.5 rounded-lg px-1 py-1 text-left transition hover:bg-ink-800"
                        onClick={() => setViewingProfileUserId(currentUser?.id)}
                    >
                        <Avatar user={currentUser} size="md" />
                        <div>
                            <p className="font-display text-sm font-semibold leading-tight text-slate-100">
                                {currentUser?.displayName || currentUser?.username}
                            </p>
                            <p className="text-xs text-slate-500">View profile</p>
                        </div>
                    </button>
                    <button className="btn-danger" onClick={handleLogout}>
                        Logout
                    </button>
                </div>

                <div className="flex items-center justify-between px-5 pb-2 pt-4">
                    <h2 className="font-display text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Rooms
                    </h2>
                    <button
                        className="rounded-md bg-teal-500/10 px-2 py-1 text-xs font-medium text-teal-400 transition hover:bg-teal-500/20"
                        onClick={() => setShowCreateRoomForm(true)}
                    >
                        + New
                    </button>
                </div>

                {joinError && (
                    <div className="mx-3 mb-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                        {joinError}
                    </div>
                )}

                <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
                    {chatRooms.length === 0 && (
                        <p className="px-2 py-6 text-center text-sm text-slate-500">
                            No rooms yet. Create the first one.
                        </p>
                    )}
                    {chatRooms.map((room) => {
                        const isActive = selectedRoom?.id === room.id;
                        const isOwner = room.createdBy && room.createdBy.id === currentUser?.id;
                        const roomOnlineCount = onlineCounts[room.id] || 0;
                        return (
                            <div
                                key={room.id}
                                onClick={() => handleJoinRoom(room)}
                                className={`group relative flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 transition ${
                                    isActive
                                        ? 'border-teal-400/40 bg-teal-500/10 text-teal-100'
                                        : 'border-transparent text-slate-300 hover:border-ink-600 hover:bg-ink-800'
                                }`}
                            >
                                <div className="flex items-center gap-2 truncate">
                                    <span
                                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                            isActive ? 'bg-teal-400' : 'bg-slate-600'
                                        }`}
                                    />
                                    <span className="truncate text-sm font-medium">{room.label}</span>
                                    {room.private && (
                                        <span className="shrink-0 text-xs text-slate-500">🔒</span>
                                    )}
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                    {roomOnlineCount > 0 && (
                                        <span className="flex items-center gap-1 rounded-full bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-400">
                                            <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                                            {roomOnlineCount}
                                        </span>
                                    )}

                                    {isOwner && (
                                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                className="rounded px-1.5 text-slate-500 opacity-0 transition hover:bg-ink-700 hover:text-slate-200 group-hover:opacity-100"
                                                onClick={() =>
                                                    setOpenMenuRoomId(openMenuRoomId === room.id ? null : room.id)
                                                }
                                            >
                                                ⋮
                                            </button>
                                            {openMenuRoomId === room.id && (
                                                <div className="absolute right-0 top-7 z-10 w-36 animate-popIn overflow-hidden rounded-lg border border-ink-600 bg-ink-800 shadow-card">
                                                    {room.private && (
                                                        <button
                                                            className="block w-full px-3 py-2 text-left text-sm text-slate-200 hover:bg-ink-700"
                                                            onClick={() => openInviteForRoom(room)}
                                                        >
                                                            Invite people
                                                        </button>
                                                    )}
                                                    <button
                                                        className="block w-full px-3 py-2 text-left text-sm text-slate-200 hover:bg-ink-700"
                                                        onClick={() => handleEditRoom(room)}
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        className="block w-full px-3 py-2 text-left text-sm text-rose-400 hover:bg-ink-700"
                                                        onClick={() => handleDeleteRoom(room.id)}
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </aside>

            {/* Main area */}
            <main className="flex-1">
                {selectedRoom ? (
                    <ChatRoom
                        currentUser={currentUser}
                        selectedRoom={selectedRoom}
                        onLogout={handleLogout}
                        onLeave={handleLeave}
                        onProfileUpdated={handleProfileUpdated}
                    />
                ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                        <span className="text-4xl">💬</span>
                        <h3 className="font-display text-lg font-medium text-slate-300">
                            Select a room to start chatting
                        </h3>
                        <p className="text-sm text-slate-500">Pick one from the sidebar, or create a new one.</p>
                    </div>
                )}
            </main>

            {/* Create / edit room modal */}
            {showCreateRoomForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn">
                    <div className="w-full max-w-sm animate-popIn rounded-2xl border border-ink-700 bg-ink-900 p-6 shadow-glow">
                        <h3 className="mb-4 font-display text-lg font-semibold text-slate-100">
                            {isEditing ? 'Edit room' : 'Create a new room'}
                        </h3>

                        <label className="field-label">Room label</label>
                        <input
                            type="text"
                            className="input-field mb-4"
                            value={newRoomLabel}
                            onChange={(e) => setNewRoomLabel(e.target.value)}
                            placeholder="e.g. Design team"
                        />

                        <label className="field-label">Privacy</label>
                        <select
                            className="input-field mb-4 appearance-none"
                            value={newRoomPrivacy}
                            onChange={(e) => setNewRoomPrivacy(e.target.value)}
                        >
                            <option value="public">Public</option>
                            <option value="private">Private</option>
                        </select>

                        {!isEditing && newRoomPrivacy === 'private' && (
                            <div className="mb-6">
                                <label className="field-label">Invite people (optional)</label>
                                <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-ink-600 bg-ink-800 p-2">
                                    {invitableUsers.length === 0 ? (
                                        <p className="px-1 py-1 text-xs text-slate-500">No other users yet.</p>
                                    ) : (
                                        invitableUsers.map((u) => (
                                            <label
                                                key={u.id}
                                                className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm text-slate-200 hover:bg-ink-700"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={inviteSelection.includes(u.id)}
                                                    onChange={() => toggleInviteSelection(u.id)}
                                                    className="accent-teal-500"
                                                />
                                                {u.username}
                                            </label>
                                        ))
                                    )}
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    Only invited people (and you) will be able to see or join this room.
                                </p>
                            </div>
                        )}
                        {isEditing && <div className="mb-2" />}

                        <div className="flex justify-end gap-2">
                            <button
                                className="btn-ghost"
                                onClick={() => {
                                    setShowCreateRoomForm(false);
                                    setIsEditing(false);
                                    setNewRoomLabel('');
                                    setNewRoomPrivacy('public');
                                    setInviteSelection([]);
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                className="btn-primary"
                                onClick={isEditing ? handleSaveEditedRoom : handleCreateRoom}
                            >
                                {isEditing ? 'Save changes' : 'Create room'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Invite modal, opened from a private room's ⋮ menu */}
            {invitingRoom && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn">
                    <div className="w-full max-w-sm animate-popIn rounded-2xl border border-ink-700 bg-ink-900 p-6 shadow-glow">
                        <h3 className="mb-1 font-display text-lg font-semibold text-slate-100">
                            Invite to {invitingRoom.label}
                        </h3>
                        <p className="mb-4 text-xs text-slate-500">
                            Pick who should be able to see and join this private room.
                        </p>
                        <div className="mb-6 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-ink-600 bg-ink-800 p-2">
                            {invitableUsers.length === 0 ? (
                                <p className="px-1 py-1 text-xs text-slate-500">No other users yet.</p>
                            ) : (
                                invitableUsers.map((u) => (
                                    <label
                                        key={u.id}
                                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm text-slate-200 hover:bg-ink-700"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={inviteSelection.includes(u.id)}
                                            onChange={() => toggleInviteSelection(u.id)}
                                            className="accent-teal-500"
                                        />
                                        {u.username}
                                    </label>
                                ))
                            )}
                        </div>
                        <div className="flex justify-end gap-2">
                            <button className="btn-ghost" onClick={() => { setInvitingRoom(null); setInviteSelection([]); }}>
                                Cancel
                            </button>
                            <button className="btn-primary" onClick={handleSendInvites}>
                                Send invites
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {viewingProfileUserId && (
                <Profile
                    userId={viewingProfileUserId}
                    currentUserId={currentUser?.id}
                    onClose={() => setViewingProfileUserId(null)}
                    onProfileUpdated={handleProfileUpdated}
                />
            )}
        </div>
    );
};

export default ChatRoomSelector;