# Radbot Labs • Wizard Tower

[Play Wizard Tower](https://studosaurus.github.io/wizard-tower/) · Choose Private duel → Host duel to invite a friend. The hosted version uses PeerJS Cloud to introduce players. The browsers exchange gameplay and opt-in audio over WebRTC. Direct connections may fail on restrictive networks. Keep invitations private.

Use Node.js 24 and desktop Chrome with WebGL 2. On Windows run Play.cmd, then open http://127.0.0.1:4180/ and leave the console running. First launch installs dependencies. For a source checkout run npm ci, npm run build and npm start. Rebuild after editing. The Vite preview alone cannot connect rooms.

## Private duels

Choose Private duel → Host duel. Choose single round or best of three and decide whether to earn forms during play. Copy the invitation into a second browser profile for local testing. On an HTTPS deployment send the invitation privately to one friend. They should choose Private duel → Join invitation. Both players select Ready. Keep the host tab active.

Voice starts off. Each player can calibrate in the lobby and select Enable casts to send only their magically altered casting voice. Selecting Enable open mic also transmits speech between casts. Hold V to talk during a duel. Release to restore your previous voice setting. You can use this without calibration if you allow microphone access. During play M turns transmission off or restores casts only. N silences the other wizard. Use headphones so the other player’s chants do not trigger your microphone.

The host runs physics, weather and combat. WebRTC carries control inputs, state and voice. The invitation service exchanges connection details in memory. Use trusted friends since peers may learn each other’s network addresses and the host controls results. Closing the host ends the match. There is no host migration or reconnect.

## Spellbook

Prepare five schools in the Grimoire. Training opens all six schools and every form. In normal play successful casts unlock new forms at 2, 4 and 6 within a school. Tap the same slot number repeatedly or use arrows to cycle available forms. Say a specific unlocked name to select it directly.

Move with WASD, aim with the mouse and zoom with the wheel. Hold F to simulate chanting and left click to release a prepared shot. X ends a channel. Q arms Mirror, then tap F or chant VEK just before impact. E selects tower rotation. Space activates Ward. B rotates wind direction. I, O and P invoke rituals when their conditions are met. Check the Grimoire for recipes. Single-player duels unlock recipes over time. Progress stays in this browser.

Watch the tower condition timers and suggested spells. Try Rain followed by Lightning or Frost. Aim at the wizard for an interrupt, or hit stone to expose supports. Persistent winds change projectile paths for both players.

## Voice

Choose Microphone Calibration, grant access, stay quiet and then speak at normal volume when prompted. If automatic calibration is uncertain, the microphone stays connected. Move the Voice trigger so the gold line is above the idle bar and below your normal speech. Check for Voice detected while talking and Below trigger when quiet. Select Back to keep playing. Audio is analyzed locally in memory. The game saves no recordings. Enabling duel voice sends processed audio to the other player. Choose Use keyboard on the calibration screen to stop capture. F works even with a microphone active.

Forgiving favors sustained voice. Rhythmic rewards a fresh onset near each beat plus duration. Advanced compares alternating low and higher syllables against the first detected pitch. When the HUD reads Say a spell, say the English spell name alone (for example, Fireball), then pause and wait for the chant prompt. The bundled Vosk recognizer runs locally. The first calibration loads a 41 MB US English model. Disable spoken selection in Settings if needed. A number key also arms the spell for your next vocal onset. F or the right mouse button can start it directly. The fictional syllables are rhythm cues, with no pronunciation check. See public/NOTICE.txt for attribution. Increased loudness above the calibrated level gives no extra credit.

Monitoring starts muted on page load. Wear headphones before raising Voice monitoring. Settings include echo, a generated reverb impulse, resonant filtering and a blend of a lowered voice synthesized with two crossfaded delay lines.

## Hosting

A localhost invitation only works on that computer. GitHub Pages and Vercel preview domains automatically use PeerJS Cloud. For a custom static domain set VITE_CLOUD=true at build time. To run the alternative self-hosted invitation service deploy one Node instance with HTTPS and WebSocket upgrades on /signal. The included render.yaml defines a Render Blueprint. Keep the package files, sources and public folder together at the service root. Exclude node_modules, dist, archives and secrets. The host supplies PORT and BIND must be 0.0.0.0. Restarting the service clears rooms.

Some networks block direct connections. For a private trial configure TURN_URL, TURN_USER and TURN_PASSWORD together if needed. Room clients receive these credentials, so use restricted temporary credentials. Add authentication, rate limits and per-session relay credentials before broad release. The current service accepts up to 32 sockets.

## Checks

Run npm test for offline mechanics and npm run test:peer with the built server running on port 4180 for two Chrome contexts, simulated microphone, decoded remote audio and damage in both directions. These checks do not cover real microphones or separate home networks.


