'use client';

import VoiceAssistant from '../components/VoiceAssistant';

export default function Page() {
  return (
    <main className="container">
      <header className="header">
        <h1>Jarvis</h1>
        <p>Your on-device voice assistant</p>
      </header>
      <VoiceAssistant />
      <footer className="footer">
        <a href="/manifest.json">Install as app</a>
      </footer>
    </main>
  );
}
