// Small notification "pop" synthesized with the Web Audio API, so there's
// no audio file to ship. Reuses a single AudioContext across calls since
// browsers cap how many can exist at once.
let audioCtx = null;

export function playNotificationSound() {
    try {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            audioCtx = new AudioContextClass();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const now = audioCtx.currentTime;

        // Two quick tones (a little "pop-pop"), each with a short fade-out
        // so it doesn't click.
        [0, 0.09].forEach((offset, i) => {
            const oscillator = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            oscillator.type = 'sine';
            oscillator.frequency.value = i === 0 ? 880 : 1175;

            gain.gain.setValueAtTime(0.0001, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.15, now + offset + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.15);

            oscillator.connect(gain);
            gain.connect(audioCtx.destination);

            oscillator.start(now + offset);
            oscillator.stop(now + offset + 0.16);
        });
    } catch (error) {
        // Autoplay restrictions or an unsupported browser - fail silently,
        // the visual/desktop notification still gets through.
        console.warn('Could not play notification sound:', error);
    }
}