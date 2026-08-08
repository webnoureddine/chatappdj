import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from './api';

const Login = ({ setCurrentUser, setIsAuthenticated }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const response = await api.post('/auth/signin', { username, password });
            const jwtToken = response.data.token;
            const userInfo = {
                id: response.data.id,
                username: response.data.username,
            };

            localStorage.setItem('currentUser', JSON.stringify(userInfo));
            localStorage.setItem('token', jwtToken);

            setCurrentUser(userInfo);
            setIsAuthenticated(true);
            navigate('/chatrooms');
        } catch (err) {
            setError('Invalid username or password');
        }
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 px-4">
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'radial-gradient(circle at 18% 20%, rgba(47,212,196,0.10), transparent 38%), radial-gradient(circle at 82% 8%, rgba(245,169,55,0.08), transparent 32%)',
                }}
            />

            <div className="relative w-full max-w-sm animate-slideUp rounded-2xl border border-ink-700 bg-ink-900/80 p-8 shadow-glow backdrop-blur">
                <div className="mb-6 flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500/15 font-display text-lg font-semibold text-teal-400">
                        C
                    </span>
                    <span className="font-display text-lg font-semibold text-slate-100">Chatterbox</span>
                </div>

                <h1 className="mb-1 font-display text-2xl font-semibold text-slate-50">Welcome back</h1>
                <p className="mb-6 text-sm text-slate-400">Sign in to jump back into your rooms.</p>

                <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                        <label htmlFor="username" className="field-label">
                            Username
                        </label>
                        <input
                            type="text"
                            className="input-field"
                            id="username"
                            placeholder="yourname"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                        />
                    </div>
                    <div>
                        <label htmlFor="password" className="field-label">
                            Password
                        </label>
                        <input
                            type="password"
                            className="input-field"
                            id="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>

                    <button className="btn-primary w-full" type="submit">
                        Sign in
                    </button>

                    {error && <p className="text-sm text-rose-400">{error}</p>}
                </form>

                <p className="mt-6 text-center text-sm text-slate-400">
                    Don&apos;t have an account?{' '}
                    <span
                        className="cursor-pointer font-medium text-teal-400 transition hover:text-teal-300"
                        onClick={() => navigate('/signup')}
                    >
                        Sign up here
                    </span>
                </p>
            </div>
        </div>
    );
};

export default Login;
