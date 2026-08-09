import React, { useState, useEffect, useRef } from 'react';
import api from './api';
import { API_BASE_URL } from '../config';
import ViewerPopup from './popup';
import { playNotificationSound } from './Notificationsound';
import Avatar from './avatar';
import Profile from './Profile';

import profileImage from './profile.png';
import seenIcon from './double-check.png';
import multipleSeenIcon from './icons8-select-24.png';

const ChatRoom = ({ currentUser, selectedRoom, onLeave, onProfileUpdated }) => {
    const [message, setMessage] = useState('');
    const [messages, setMessages] = useState([]);
    const [viewers, setViewers] = useState({});
    const [showViewerPopup, setShowViewerPopup] = useState(null);
    const [onlineUsers, setOnlineUsers] = useState([]);
    const [showOnlinePopup, setShowOnlinePopup] = useState(false);
    const [viewingProfileUserId, setViewingProfileUserId] = useState(null);
    const chatAreaRef = useRef(null);
    const endOfMessagesRef = useRef(null);
    const token = localStorage.getItem('token');

    const scrollToBottom = () => {
        if (endOfMessagesRef.current) {
            endOfMessagesRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    };

    const scrollToUnseenMessage = (unseenMessages) => {
        if (unseenMessages.length > 0) {
            const firstUnseenMessageId = unseenMessages[0].id;
            const unseenMessageElement = document.getElementById(`message-${firstUnseenMessageId}`);
            if (unseenMessageElement) {
                unseenMessageElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
            }
        }
    };

    const fetchMessages = async () => {
        try {
            const response = await api.get(`/message/${selectedRoom.id}`);
            setMessages(response.data);

            const unseenResponse = await api.get(
                `/message/${selectedRoom.id}/${currentUser.id}/unseenMessages`
            );
            const unseenMessages = unseenResponse.data;

            if (unseenMessages.length > 0) {
                await api.post(
                    `/message/${selectedRoom.id}/${currentUser.id}/markseen`,
                    unseenMessages.map((msg) => msg.id)
                );
                scrollToUnseenMessage(unseenMessages);
            }

            response.data.forEach(async (msg) => {
                const viewersResponse = await api.get(
                    `/message/${selectedRoom.id}/${msg.id}/${currentUser.id}/viewers`
                );
                setViewers((prevViewers) => ({
                    ...prevViewers,
                    [msg.id]: viewersResponse.data,
                }));
            });

            scrollToBottom();
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    };

    const markMessageAsSeen = async (messageId) => {
        try {
            await api.post(`/message/${selectedRoom.id}/${currentUser.id}/markseen`, [messageId]);
        } catch (error) {
            console.error('Error marking message as seen:', error);
        }
    };

    // Ask for desktop-notification permission once, the first time a room
    // is opened. If the user denies it we just never notify - no re-prompt.
    useEffect(() => {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    const notifyNewMessage = (msg) => {
        // Only alert about messages from other people.
        if (msg.user?.id === currentUser?.id) return;

        // Sound plays for every incoming message, whether or not the tab
        // is focused - like most chat apps.
        playNotificationSound();

        // The desktop notification is just for when they're not looking -
        // if the tab is visible they can already see the message arrive.
        if (document.visibilityState === 'visible') return;
        if (!('Notification' in window) || Notification.permission !== 'granted') return;

        const notification = new Notification(`${msg.user?.username || 'Someone'} in ${selectedRoom.label}`, {
            body: msg.message,
            tag: `room-${selectedRoom.id}`,
        });
        notification.onclick = () => {
            window.focus();
            notification.close();
        };
    };

    useEffect(() => {
        let hasFetchedUnseenMessages = false;
        const handleMouseMove = async () => {
            if (!hasFetchedUnseenMessages) {
                try {
                    const unseenResponse = await api.get(
                        `/message/${selectedRoom.id}/${currentUser.id}/unseenMessages`
                    );
                    const unseenMessages = unseenResponse.data;
                    if (unseenMessages.length > 0) {
                        await api.post(
                            `/message/${selectedRoom.id}/${currentUser.id}/markseen`,
                            unseenMessages.map((msg) => msg.id)
                        );
                        scrollToUnseenMessage(unseenMessages);
                    }
                } catch (error) {
                    console.error('Error fetching unseen messages:', error);
                }

                hasFetchedUnseenMessages = true;
            }
        };

        if (selectedRoom?.id) {
            fetchMessages();
            setOnlineUsers([]);

            // Native EventSource can't send custom headers, so identity for
            // this connection (used for the online-presence feature) is
            // passed as a query param instead - the backend reads it from
            // there.
            const eventSource = new EventSource(
                `${API_BASE_URL}/message/sse/room/${selectedRoom.id}?token=${encodeURIComponent(token || '')}`
            );
            eventSource.onopen = () => {
                console.log('Connection to server opened.');
            };

            eventSource.onmessage = (event) => {
                const data = JSON.parse(event.data);
                if (data.presence) {
                    setOnlineUsers(data.users || []);
                } else if (data.message) {
                    markMessageAsSeen(data.id);
                    setMessages((prevMessages) => [...prevMessages, data]);
                    notifyNewMessage(data);
                    scrollToBottom();
                } else {
                    setViewers((prevViewers) => ({
                        ...prevViewers,
                        [data.messageId]: data.viewers,
                    }));
                }
            };

            document.addEventListener('mousemove', handleMouseMove);

            return () => {
                eventSource.close();
                document.removeEventListener('mousemove', handleMouseMove);
            };
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedRoom?.id]);

    const sendMessage = async (e) => {
        e.preventDefault();
        if (message.trim()) {
            const newMessage = {
                message: message,
                user: { id: currentUser.id, username: currentUser.username },
                room: { id: selectedRoom.id, label: selectedRoom.label },
            };

            try {
                await api.post('/message', newMessage);
                setMessage('');
            } catch (error) {
                console.error('Error sending message:', error);
            }
        }
    };

    const toggleViewerPopup = (messageId) => {
        setShowViewerPopup(showViewerPopup === messageId ? null : messageId);
    };

    const otherOnlineUsers = onlineUsers.filter((u) => u.id !== currentUser?.id);
    const visibleAvatars = otherOnlineUsers.slice(0, 3);
    const extraOnlineCount = otherOnlineUsers.length - visibleAvatars.length;

    return (
        <div className="flex h-screen flex-col bg-ink-950">
            {/* Navbar */}
            <nav className="flex shrink-0 items-center justify-between border-b border-ink-700 bg-ink-900/60 px-5 py-3.5">
                <div className="flex items-center gap-3">
                    <img src={profileImage} alt="Avatar" className="h-9 w-9 rounded-full border border-ink-600 object-cover" />
                    <div>
                        <p className="font-display text-sm font-semibold leading-tight text-slate-100">
                            {selectedRoom.label}
                        </p>
                        <p className="text-xs text-slate-500">{currentUser.username}</p>
                    </div>
                </div>

                <div className="relative flex items-center gap-3">
                    <button
                        onClick={() => setShowOnlinePopup((v) => !v)}
                        className="flex items-center gap-2 rounded-full border border-ink-600 bg-ink-800 py-1 pl-1 pr-3 text-xs text-slate-300 transition hover:border-teal-400/50"
                    >
                        <span className="flex -space-x-2">
                            {visibleAvatars.length === 0 ? (
                                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-ink-600 bg-ink-700 text-[10px] text-slate-500">
                                    –
                                </span>
                            ) : (
                                visibleAvatars.map((u) => (
                                    <span
                                        key={u.id}
                                        title={u.username}
                                        className="flex h-6 w-6 items-center justify-center rounded-full border border-ink-800 bg-teal-500/20 text-[10px] font-semibold text-teal-300"
                                    >
                                        {u.username?.[0]?.toUpperCase() || '?'}
                                    </span>
                                ))
                            )}
                            {extraOnlineCount > 0 && (
                                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-ink-800 bg-ink-700 text-[10px] text-slate-300">
                                    +{extraOnlineCount}
                                </span>
                            )}
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                            {otherOnlineUsers.length} online
                        </span>
                    </button>

                    {showOnlinePopup && (
                        <div className="absolute right-0 top-11 z-10 w-48 animate-popIn overflow-hidden rounded-lg border border-ink-600 bg-ink-800 py-1 shadow-card">
                            {otherOnlineUsers.length === 0 ? (
                                <p className="px-3 py-2 text-xs text-slate-500">No one else is online right now.</p>
                            ) : (
                                otherOnlineUsers.map((u) => (
                                    <div
                                        key={u.id}
                                        className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm text-slate-200 hover:bg-ink-700"
                                        onClick={() => {
                                            setViewingProfileUserId(u.id);
                                            setShowOnlinePopup(false);
                                        }}
                                    >
                                        <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                                        {u.username}
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    <button className="btn-ghost" onClick={onLeave}>
                        Leave room
                    </button>
                </div>
            </nav>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-8" ref={chatAreaRef}>
                <div className="mx-auto flex max-w-2xl flex-col gap-3">
                    {messages.map((msg) => {
                        const isSent = msg.user?.id === currentUser?.id;
                        return (
                            <div
                                key={msg.id}
                                id={`message-${msg.id}`}
                                className={`flex items-end gap-2 ${isSent ? 'flex-row-reverse self-end' : 'self-start'}`}
                            >
                                <button
                                    onClick={() => msg.user?.id && setViewingProfileUserId(msg.user.id)}
                                    className="shrink-0"
                                    disabled={!msg.user?.id}
                                >
                                    <Avatar user={msg.user} size="sm" />
                                </button>
                                <div className={`flex max-w-xs flex-col sm:max-w-md ${isSent ? 'items-end' : 'items-start'}`}>
                                    {!isSent && (
                                        <span className="mb-1 px-1 text-xs font-medium text-slate-500">
                                            {msg.user ? msg.user.username : 'Unknown User'}
                                        </span>
                                    )}
                                    <div
                                        className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-card ${
                                            isSent
                                                ? 'rounded-br-sm bg-teal-500 text-ink-950'
                                                : 'rounded-bl-sm border border-ink-700 bg-ink-800 text-slate-100'
                                        }`}
                                    >
                                        {msg.message || ''}
                                    </div>
                                    <div className="mt-1 flex items-center gap-2 px-1">
                                        <span className="font-mono text-[10px] text-slate-500">
                                            {new Date(msg.date).toLocaleString('en-GB', {
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            })}
                                        </span>
                                        {isSent && (
                                            <button
                                                onClick={() => toggleViewerPopup(msg.id)}
                                                className="flex items-center gap-1 text-slate-500 transition hover:text-teal-400"
                                            >
                                                <img
                                                    src={viewers[msg.id]?.length > 0 ? seenIcon : multipleSeenIcon}
                                                    alt="Seen"
                                                    className="h-3.5 w-3.5 opacity-70"
                                                />
                                                <span className="font-mono text-[10px]">
                                                    {viewers[msg.id]?.length || 0}
                                                </span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    <div ref={endOfMessagesRef} />
                </div>
            </div>

            {showViewerPopup && viewers[showViewerPopup] && (
                <ViewerPopup viewers={viewers[showViewerPopup]} onClose={() => setShowViewerPopup(null)} />
            )}

            {/* Composer */}
            <form onSubmit={sendMessage} className="flex shrink-0 items-center gap-3 border-t border-ink-700 bg-ink-900/60 px-4 py-3 sm:px-8">
                <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type a message…"
                    className="input-field flex-1"
                />
                <button type="submit" className="btn-primary shrink-0">
                    Send
                </button>
            </form>

            {viewingProfileUserId && (
                <Profile
                    userId={viewingProfileUserId}
                    currentUserId={currentUser?.id}
                    onClose={() => setViewingProfileUserId(null)}
                    onProfileUpdated={onProfileUpdated}
                />
            )}
        </div>
    );
};

export default ChatRoom;