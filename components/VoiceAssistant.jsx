'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { parseCommand } from '../lib/commandParser';

function speak(text) {
  try {
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis?.getVoices?.() || [];
    const preferred = voices.find(v => /en-US|en-GB/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    utter.rate = 1.02;
    utter.pitch = 1.0;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  } catch {}
}

export default function VoiceAssistant() {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [log, setLog] = useState([]);
  const [textCmd, setTextCmd] = useState('');
  const recognitionRef = useRef(null);

  const SpeechRecognition = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }, []);

  useEffect(() => {
    setSupported(Boolean(SpeechRecognition));
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (e) => {
      let interim = '';
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) final += res[0].transcript;
        else interim += res[0].transcript;
      }
      if (interim) setInterimTranscript(interim.trim());
      if (final) {
        const text = final.trim();
        setInterimTranscript('');
        setFinalTranscript(text);
        handleCommand(text);
      }
    };
    recognition.onerror = () => {
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
  }, [SpeechRecognition]);

  const appendLog = useCallback((role, message) => {
    setLog(l => [{ role, message, id: Date.now().toString(36) }, ...l].slice(0, 100));
  }, []);

  const executeAction = useCallback((action) => {
    switch (action.type) {
      case 'call': {
        const tel = action.payload.number.replace(/[^+\d]/g, '');
        window.location.href = `tel:${tel}`;
        speak(`Calling ${action.payload.spoken || tel}`);
        break;
      }
      case 'sms': {
        const tel = action.payload.number.replace(/[^+\d]/g, '');
        const body = encodeURIComponent(action.payload.message || '');
        window.location.href = `sms:${tel}?body=${body}`;
        speak(`Messaging ${action.payload.spoken || tel}`);
        break;
      }
      case 'email': {
        const to = encodeURIComponent(action.payload.to);
        const subject = encodeURIComponent(action.payload.subject || '');
        const body = encodeURIComponent(action.payload.body || '');
        window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
        speak(`Opening email`);
        break;
      }
      case 'openApp': {
        const url = action.payload.url;
        const newTab = window.open(url, '_blank', 'noopener,noreferrer');
        if (!newTab) window.location.href = url;
        speak(`Opening ${action.payload.app}`);
        break;
      }
      case 'openUrl': {
        const url = action.payload.url;
        const newTab = window.open(url, '_blank', 'noopener,noreferrer');
        if (!newTab) window.location.href = url;
        speak(`Opening link`);
        break;
      }
      case 'maps': {
        const q = encodeURIComponent(action.payload.query);
        const url = `https://www.google.com/maps/search/?api=1&query=${q}`;
        const newTab = window.open(url, '_blank', 'noopener,noreferrer');
        if (!newTab) window.location.href = url;
        speak(`Showing directions to ${action.payload.query}`);
        break;
      }
      case 'reminder': {
        const item = { id: crypto.randomUUID(), text: action.payload.text, dueAt: Date.now() + (action.payload.minutes * 60000) };
        const existing = JSON.parse(localStorage.getItem('jarvis.reminders') || '[]');
        existing.push(item);
        localStorage.setItem('jarvis.reminders', JSON.stringify(existing));
        setTimeout(() => {
          try {
            new Notification('Reminder', { body: item.text });
            speak(`Reminder: ${item.text}`);
          } catch {
            speak(`Reminder: ${item.text}`);
            alert(`Reminder: ${item.text}`);
          }
        }, action.payload.minutes * 60000);
        speak(`Reminder set for ${action.payload.minutes} minutes`);
        break;
      }
      default:
        speak('Sorry, I cannot do that yet.');
    }
  }, []);

  const handleCommand = useCallback((text) => {
    appendLog('You', text);
    const action = parseCommand(text);
    if (action) {
      appendLog('Jarvis', action.say || 'Okay.');
      try { executeAction(action); } catch {}
    } else {
      appendLog('Jarvis', "I didn't catch that. Try: 'call 1234567890'");
      speak("I didn't catch that. Try saying call followed by a number.");
    }
  }, [appendLog, executeAction]);

  const toggle = useCallback(async () => {
    if (!supported) return;
    const rec = recognitionRef.current;
    if (!rec) return;
    if (listening) {
      rec.stop();
      setListening(false);
      return;
    }
    try {
      // Permissions: ask for mic and notifications early
      await navigator.mediaDevices?.getUserMedia?.({ audio: true }).catch(() => {});
      if (Notification?.permission === 'default') await Notification.requestPermission().catch(() => {});
      setFinalTranscript('');
      setInterimTranscript('');
      rec.start();
      setListening(true);
      speak('Listening');
    } catch (e) {
      setListening(false);
    }
  }, [listening, supported]);

  const onSubmitText = useCallback((e) => {
    e.preventDefault();
    const t = textCmd.trim();
    if (!t) return;
    setTextCmd('');
    handleCommand(t);
  }, [textCmd, handleCommand]);

  return (
    <section className="panel">
      <div className="controls">
        <button className={`mic ${listening ? 'active' : ''}`} onClick={toggle} aria-pressed={listening}>
          <span>{listening ? '? Listening' : '?? Tap to speak'}</span>
        </button>
        <span className="badge">{supported ? 'Voice ready' : 'Voice unsupported, type below'}</span>
      </div>

      {(interimTranscript || finalTranscript) && (
        <div style={{marginTop:12}} className="transcript">
          <div className="hint">Heard</div>
          <div>{interimTranscript || finalTranscript}</div>
        </div>
      )}

      <form className="input" onSubmit={onSubmitText}>
        <input
          value={textCmd}
          onChange={(e) => setTextCmd(e.target.value)}
          placeholder="Type a command: call 1234567890, text 123 hi, open instagram, navigate to Paris, email hi@example.com subject hello body hey"
          aria-label="Type a voice command"
        />
        <button type="submit">Send</button>
      </form>

      <div className="log" style={{marginTop:12}}>
        {log.map(item => (
          <div className="log-item" key={item.id}>
            <div className="role">{item.role}</div>
            <div className="bubble">{item.message}</div>
          </div>
        ))}
      </div>

      <div className="hint" style={{marginTop:10}}>
        Try: "call mom", "text 123456 hi", "open whatsapp", "navigate to coffee", "email hello@example.com subject hi body what's up", "set reminder in 10 minutes take a break"
      </div>
    </section>
  );
}
