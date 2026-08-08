import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './component/Login';
import Signup from './component/Signup';
import ChatRoomSelector from './component/Room';
import ChatRoom from './component/ChatRoom';

const App = () => {
    const [currentUser, setCurrentUser] = useState(() => {
        const storedUser = localStorage.getItem('currentUser');
        return storedUser ? JSON.parse(storedUser) : null;
    });

    const [selectedRoom, setSelectedRoom] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(() => {
        const token = localStorage.getItem('token');
        return !!token;
    });

    useEffect(() => {
        // Check for updates in authentication status on every render
        const token = localStorage.getItem('token');
        setIsAuthenticated(!!token);
    }, [currentUser]);

    const handleLogout = () => {
        setCurrentUser(null);
        setIsAuthenticated(false);
        localStorage.removeItem('token');
        localStorage.removeItem('currentUser');
    };

    return (
        <Router>
            <Routes>
                {/* Login, redirecting to chatrooms if already authenticated */}
                <Route
                    path="/login"
                    element={
                        isAuthenticated ? (
                            <Navigate to="/chatrooms" />
                        ) : (
                            <Login setCurrentUser={setCurrentUser} setIsAuthenticated={setIsAuthenticated} />
                        )
                    }
                />

                {/* Signup */}
                <Route
                    path="/signup"
                    element={
                        isAuthenticated ? (
                            <Navigate to="/chatrooms" />
                        ) : (
                            <Signup setCurrentUser={setCurrentUser} setIsAuthenticated={setIsAuthenticated} />
                        )
                    }
                />

                {/* Default route redirects based on auth state */}
                <Route path="/" element={<Navigate to={isAuthenticated ? '/chatrooms' : '/login'} />} />

                {/* Chat room selection, protected by authentication */}
                <Route
                    path="/chatrooms"
                    element={
                        isAuthenticated ? (
                            <ChatRoomSelector currentUser={currentUser} setSelectedRoom={setSelectedRoom} />
                        ) : (
                            <Navigate to="/login" />
                        )
                    }
                />

                {/* Specific chat room, protected by authentication */}
                <Route
                    path="/chatroom/:roomId"
                    element={
                        isAuthenticated ? (
                            <ChatRoom
                                currentUser={currentUser}
                                selectedRoom={selectedRoom}
                                onLogout={handleLogout}
                                onLeave={() => setSelectedRoom(null)}
                            />
                        ) : (
                            <Navigate to="/login" />
                        )
                    }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to={isAuthenticated ? '/chatrooms' : '/login'} />} />
            </Routes>
        </Router>
    );
};

export default App;
