import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from './api';

const Signup = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSignup = async (e) => {
        e.preventDefault();
        try {
            await api.post('/auth/signup', { username, password });
            navigate('/login');
        } catch (err) {
            if (err.response && err.response.status === 409) {
                setError('User already exists. Please try a different username.');
            } else {
                setError('Error creating account. Please try again.');
            }
        }
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 px-4">
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'radial-gradient(circle at 82% 15%, rgba(47,212,196,0.10), transparent 38%), radial-gradient(circle at 15% 85%, rgba(245,169,55,0.08), transparent 32%)',
                }}
            />

            <div className="relative w-full max-w-sm animate-slideUp rounded-2xl border border-ink-700 bg-ink-900/80 p-8 shadow-glow backdrop-blur">
                <div className="mb-6 flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500/15 font-display text-lg font-semibold text-teal-400">
                        C
                    </span>
                    <span className="font-display text-lg font-semibold text-slate-100">Chatterbox</span>
                </div>

                <h1 className="mb-1 font-display text-2xl font-semibold text-slate-50">Create an account</h1>
                <p className="mb-6 text-sm text-slate-400">Pick a username and password to get started.</p>

                <form onSubmit={handleSignup} className="space-y-4">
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
                        Sign up
                    </button>

                    {error && <p className="text-sm text-rose-400">{error}</p>}
                </form>

                <p className="mt-6 text-center text-sm text-slate-400">
                    Already have an account?{' '}
                    <span
                        className="cursor-pointer font-medium text-teal-400 transition hover:text-teal-300"
                        onClick={() => navigate('/login')}
                    >
                        Log in here
                    </span>
                </p>
            </div>
        </div>
    );
};

export default Signup;
