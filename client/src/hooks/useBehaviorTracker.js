import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../api/client.js';

const SIMULATED_PROFILES = {
  engaged: {
    mouse_speed_avg: 150,
    mouse_speed_std: 28,
    mouse_distance: 5200,
    scroll_speed_avg: 48,
    scroll_depth: 76,
    scroll_direction_changes: 2,
    click_count: 6,
    idle_time_ratio: 0.06,
    focus_changes: 0,
    time_on_page: 300,
    reading_speed: 220,
  },
  drifting: {
    mouse_speed_avg: 65,
    mouse_speed_std: 75,
    mouse_distance: 1650,
    scroll_speed_avg: 145,
    scroll_depth: 42,
    scroll_direction_changes: 6,
    click_count: 1,
    idle_time_ratio: 0.28,
    focus_changes: 3,
    time_on_page: 140,
    reading_speed: 95,
  },
  disengaged: {
    mouse_speed_avg: 14,
    mouse_speed_std: 110,
    mouse_distance: 240,
    scroll_speed_avg: 230,
    scroll_depth: 12,
    scroll_direction_changes: 10,
    click_count: 0,
    idle_time_ratio: 0.68,
    focus_changes: 7,
    time_on_page: 35,
    reading_speed: 24,
  },
};

export function useBehaviorTracker(sessionId, { onPrediction } = {}) {
  const [attentionState, setAttentionState] = useState('unknown');
  const [attentionConfidence, setAttentionConfidence] = useState(0);
  const [probabilities, setProbabilities] = useState({
    engaged: 0.33,
    drifting: 0.33,
    disengaged: 0.34,
  });
  const [stats, setStats] = useState({
    elapsedSec: 0,
    scrollDepth: 0,
    readingProgress: 0,
    isIdle: false,
    idleSec: 0,
    isFocused: true,
    eventsSent: 0,
  });

  const bufferRef = useRef([]);
  const recentRef = useRef([]);
  const stateRef = useRef({
    lastMouseMove: 0,
    lastScroll: 0,
    lastActivity: Date.now(),
    isIdle: false,
    isFocused: true,
    maxScrollDepth: 0,
    startTime: Date.now(),
    totalEventsSent: 0,
    lastMouseX: 0,
    lastMouseY: 0,
    mouseDistance: 0,
    scrollDirectionChanges: 0,
    lastScrollDirection: null,
    lastScrollPosition: 0,
  });

  const onPredictionRef = useRef(onPrediction);
  onPredictionRef.current = onPrediction;

  const addEvent = useCallback((type, data) => {
    const ev = {
      type,
      data,
      timestamp: new Date().toISOString(),
    };
    bufferRef.current.push(ev);
    recentRef.current.push(ev);
    if (recentRef.current.length > 200) {
      recentRef.current = recentRef.current.slice(-200);
    }
  }, []);

  const simulateAttention = useCallback(
    async (profileName) => {
      const features = SIMULATED_PROFILES[profileName];
      if (!features || !sessionId) return;
      try {
        const prediction = await api.predictAttention({
          session_id: sessionId,
          features,
        });
        setAttentionState(prediction.state);
        setAttentionConfidence(prediction.confidence);
        setProbabilities(prediction.probabilities);
        if (onPredictionRef.current) onPredictionRef.current(prediction);
      } catch (err) {
        console.error('Simulation prediction failed:', err);
      }
    },
    [sessionId]
  );

  useEffect(() => {
    if (!sessionId) return;

    const s = {
      lastMouseMove: 0,
      lastScroll: 0,
      lastActivity: Date.now(),
      isIdle: false,
      isFocused: !document.hidden,
      maxScrollDepth: 0,
      startTime: Date.now(),
      totalEventsSent: 0,
      lastMouseX: 0,
      lastMouseY: 0,
      mouseDistance: 0,
      scrollDirectionChanges: 0,
      lastScrollDirection: null,
      lastScrollPosition: window.scrollY || 0,
    };
    stateRef.current = s;
    bufferRef.current = [];
    recentRef.current = [];

    const handleMouseMove = (event) => {
      const now = Date.now();
      if (now - s.lastMouseMove < 250) return;
      const dx = event.clientX - s.lastMouseX;
      const dy = event.clientY - s.lastMouseY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const dt = now - s.lastMouseMove;
      const velocity = dt > 0 ? dist / dt : 0;
      s.mouseDistance += dist;

      addEvent('mouse_move', {
        x: event.clientX,
        y: event.clientY,
        velocity: Math.round(velocity * 100) / 100,
        totalDistance: Math.round(s.mouseDistance),
      });

      s.lastMouseX = event.clientX;
      s.lastMouseY = event.clientY;
      s.lastMouseMove = now;
      s.lastActivity = now;
    };

    const handleScroll = () => {
      const scrollY = window.scrollY;
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      const percent = scrollHeight > 0 ? Math.min(100, Math.round((scrollY / scrollHeight) * 100)) : 0;

      setStats((prev) => ({
        ...prev,
        readingProgress: percent,
        scrollDepth: Math.max(prev.scrollDepth, percent),
      }));

      const now = Date.now();
      if (now - s.lastScroll < 300) return;

      const direction = scrollY > s.lastScrollPosition ? 'down' : 'up';
      if (s.lastScrollDirection && direction !== s.lastScrollDirection) {
        s.scrollDirectionChanges++;
      }
      s.maxScrollDepth = Math.max(s.maxScrollDepth, percent);

      const delta = Math.abs(scrollY - s.lastScrollPosition);
      const dt = now - s.lastScroll;
      const speed = dt > 0 ? delta / dt : 0;

      addEvent('scroll', {
        position: scrollY,
        percent,
        direction,
        speed: Math.round(speed * 100) / 100,
        maxDepth: s.maxScrollDepth,
        directionChanges: s.scrollDirectionChanges,
      });

      s.lastScrollPosition = scrollY;
      s.lastScrollDirection = direction;
      s.lastScroll = now;
      s.lastActivity = now;
    };

    const handleClick = (event) => {
      const target = event.target;
      const tagName = target?.tagName ? target.tagName.toLowerCase() : 'unknown';
      const className = typeof target?.className === 'string' ? target.className.substring(0, 50) : '';
      addEvent('click', {
        x: event.clientX,
        y: event.clientY,
        target: tagName,
        className,
        isLink: tagName === 'a',
        isButton: tagName === 'button',
      });
      s.lastActivity = Date.now();
    };

    const handleVisibility = () => {
      const visible = !document.hidden;
      addEvent('focus_change', {
        isFocused: visible,
        awayDuration: visible ? Date.now() - s.lastActivity : 0,
      });
      s.isFocused = visible;
      if (visible) s.lastActivity = Date.now();
      setStats((prev) => ({ ...prev, isFocused: visible }));
    };

    document.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('click', handleClick);
    document.addEventListener('visibilitychange', handleVisibility);

    // Idle & live UI tick
    const uiInterval = setInterval(() => {
      const now = Date.now();
      const sinceActivity = now - s.lastActivity;
      const wasIdle = s.isIdle;
      s.isIdle = sinceActivity > 10000;

      if (s.isIdle !== wasIdle) {
        addEvent('idle_change', {
          isIdle: s.isIdle,
          idleDuration: s.isIdle ? sinceActivity : 0,
        });
      }

      setStats((prev) => ({
        ...prev,
        elapsedSec: Math.floor((now - s.startTime) / 1000),
        isIdle: s.isIdle,
        idleSec: s.isIdle ? Math.round(sinceActivity / 1000) : 0,
        scrollDepth: s.maxScrollDepth,
        eventsSent: s.totalEventsSent,
      }));
    }, 1000);

    // Batch sender every 5s
    const batchInterval = setInterval(async () => {
      if (bufferRef.current.length === 0) return;
      const batch = bufferRef.current.splice(0);
      try {
        const res = await api.sendInteractions(sessionId, batch);
        s.totalEventsSent += res.saved || 0;
        setStats((prev) => ({ ...prev, eventsSent: s.totalEventsSent }));
      } catch {
        bufferRef.current.unshift(...batch);
      }
    }, 5000);

    // ML prediction every 10s
    const predictInterval = setInterval(async () => {
      const cutoff = Date.now() - 45000;
      const windowEvents = recentRef.current.filter(
        (e) => new Date(e.timestamp).getTime() >= cutoff
      );
      if (windowEvents.length < 3 && !s.isIdle) return;

      const idleSeconds = s.isIdle ? Math.round((Date.now() - s.lastActivity) / 1000) : 0;
      const elapsedSeconds = Math.round((Date.now() - s.startTime) / 1000);

      try {
        const prediction = await api.predictAttention({
          session_id: sessionId,
          events: windowEvents.length > 0 ? windowEvents.slice(-100) : recentRef.current.slice(-20),
          context: {
            elapsedSeconds,
            idleSeconds,
            isFocused: s.isFocused,
            maxScrollDepth: s.maxScrollDepth,
          },
        });
        setAttentionState(prediction.state);
        setAttentionConfidence(prediction.confidence);
        setProbabilities(prediction.probabilities);
        if (onPredictionRef.current) onPredictionRef.current(prediction);
      } catch (err) {
        console.error('Prediction error:', err);
      }
    }, 10000);

    const endViaBeacon = () => {
      if (bufferRef.current.length > 0) {
        const payload = JSON.stringify({
          session_id: sessionId,
          events: bufferRef.current.splice(0),
        });
        navigator.sendBeacon(
          '/api/interactions',
          new Blob([payload], { type: 'application/json' })
        );
      }
      navigator.sendBeacon(
        `/api/session/${sessionId}/end`,
        new Blob([JSON.stringify({ maxScrollDepth: s.maxScrollDepth })], {
          type: 'application/json',
        })
      );
    };

    window.addEventListener('beforeunload', endViaBeacon);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('click', handleClick);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', endViaBeacon);
      clearInterval(uiInterval);
      clearInterval(batchInterval);
      clearInterval(predictInterval);
      endViaBeacon();
    };
  }, [sessionId, addEvent]);

  return {
    attentionState,
    attentionConfidence,
    probabilities,
    stats,
    simulateAttention,
  };
}
