import React from 'react';

const SIZE_CLASSES = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-7 w-7 text-[10px]',
    md: 'h-9 w-9 text-sm',
    lg: 'h-20 w-20 text-2xl',
};

// Renders a user's avatar image if they have one, otherwise a colored
// circle with their initial. `user` just needs `username` and optionally
// `displayName` / `avatar`.
const Avatar = ({ user, size = 'md', className = '' }) => {
    const label = user?.displayName || user?.username || '?';
    const initial = label[0]?.toUpperCase() || '?';
    const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

    if (user?.avatar) {
        return (
            <img
                src={user.avatar}
                alt={label}
                className={`shrink-0 rounded-full border border-ink-600 object-cover ${sizeClass} ${className}`}
            />
        );
    }

    return (
        <span
            className={`flex shrink-0 items-center justify-center rounded-full border border-ink-600 bg-teal-500/15 font-display font-semibold text-teal-400 ${sizeClass} ${className}`}
        >
            {initial}
        </span>
    );
};

export default Avatar;