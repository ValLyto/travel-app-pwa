import { useEffect, useRef, useState } from 'react';

function getSpeechErrorMessage(error) {
  if (error === 'not-allowed' || error === 'service-not-allowed') {
    return 'Microphone access was denied. Check your browser permissions.';
  }
  if (error === 'no-speech') return 'No speech was detected. Try again.';
  if (error === 'audio-capture') return 'No microphone is available.';
  if (error === 'network') return 'Voice recognition needs a network connection.';
  return 'Voice recognition could not start. Please try again.';
}

function appendTranscript(current, addition) {
  const text = addition.trim();
  if (!text) return current;
  return current ? `${current}${/\s$/.test(current) ? '' : ' '}${text}` : text;
}

export default function useSpeechNotes() {
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState('');
  const supported = typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  function stopListening() {
    recognitionRef.current?.stop();
  }

  function startListening(onFinalTranscript, language = 'en-GB') {
    if (typeof window === 'undefined') {
      setError('Voice input is unavailable in this environment.');
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setError('Voice input unavailable in this browser.');
      return;
    }
    if (recognitionRef.current) return;

    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    setError('');
    setInterimTranscript('');
    setFinalTranscript('');
    setListening(true);

    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) final = appendTranscript(final, transcript);
        else interim = appendTranscript(interim, transcript);
      }
      if (interim) setInterimTranscript(interim);
      if (final) {
        setFinalTranscript((current) => appendTranscript(current, final));
        onFinalTranscript?.(final);
        setInterimTranscript('');
      }
    };
    recognition.onerror = (event) => {
      setError(getSpeechErrorMessage(event.error));
      setListening(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      setInterimTranscript('');
    };

    try {
      recognition.start();
    } catch (startError) {
      recognitionRef.current = null;
      setListening(false);
      setError(startError.message || 'Voice recognition could not start.');
    }
  }

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onend = null;
    recognition.onerror = null;
    recognition.onresult = null;
    recognition.stop();
    recognitionRef.current = null;
  }, []);

  return {
    supported,
    listening,
    interimTranscript,
    finalTranscript,
    error,
    startListening,
    stopListening,
  };
}
