import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../api/client.js';

const MICRO_ACTIVITIES = [
  {
    type: 'reflection',
    title: 'Quick Reflection',
    prompt: 'In your own words, summarize the key concept from the last section you read.',
    duration: 30,
  },
  {
    type: 'connection',
    title: 'Make a Connection',
    prompt: 'Think of a real-world example of the concept being discussed. How does it apply?',
    duration: 20,
  },
  {
    type: 'predict',
    title: "Predict What's Next",
    prompt: "Based on what you've read so far, what do you think the next section will cover?",
    duration: 15,
  },
];

const FALLBACK_QUIZZES = [
  {
    question: 'Which learning strategy strengthens memory by actively testing yourself?',
    options: ['Passive re-reading', 'Active recall', 'Continuous scrolling'],
    correct: 1,
    hint: 'Quizzes trigger this cognitive mechanism!',
  },
];

export function useAdaptationEngine({
  sessionId,
  lessonId,
  quizzes = [],
  attentionState,
  elapsedSec,
  abGroup = 'treatment',
  lessonTextSummaryPoints = [],
  onXpChange,
}) {
  const [activeIntervention, setActiveIntervention] = useState(null);
  const [interventionCount, setInterventionCount] = useState(0);
  const [history, setHistory] = useState([]);

  const lastInterventionTimeRef = useRef(0);
  const usedQuizIndicesRef = useRef([]);
  const countRef = useRef(0);
  const cooldownMs = 30000;

  const triggerIntervention = useCallback(
    async (forcedType = null) => {
      if (!sessionId || !lessonId) return;

      let type = forcedType;
      if (!type) {
        if (attentionState === 'drifting') {
          type = countRef.current % 2 === 0 ? 'quiz' : 'summary';
        } else if (attentionState === 'disengaged') {
          const mod = countRef.current % 3;
          type = mod === 0 ? 'break_prompt' : mod === 1 ? 'micro_activity' : 'quiz';
        } else {
          return;
        }
      }

      let payload = null;
      let details = '';

      if (type === 'quiz') {
        const bank = quizzes.length > 0 ? quizzes : FALLBACK_QUIZZES;
        let available = bank
          .map((_, idx) => idx)
          .filter((idx) => !usedQuizIndicesRef.current.includes(idx));
        if (available.length === 0) {
          usedQuizIndicesRef.current = [];
          available = bank.map((_, idx) => idx);
        }
        const idx = available[Math.floor(Math.random() * available.length)];
        usedQuizIndicesRef.current.push(idx);
        const quiz = bank[idx];
        details = quiz.question;
        payload = { type: 'quiz', quiz, openedAt: Date.now() };
      } else if (type === 'summary') {
        const points =
          lessonTextSummaryPoints.length > 0
            ? lessonTextSummaryPoints
            : [
                'Focus on core definitions and real-world analogies in this section.',
                'Compare tradeoffs and key principles shown in the reference table.',
              ];
        details = points.join(' | ');
        payload = { type: 'summary', points };
      } else if (type === 'break_prompt') {
        const elapsedMin = Math.max(1, Math.round((elapsedSec || 60) / 60));
        details = `Break suggested after ${elapsedMin} minutes`;
        payload = { type: 'break_prompt', elapsedMin };
      } else if (type === 'micro_activity') {
        const activity =
          MICRO_ACTIVITIES[Math.floor(Math.random() * MICRO_ACTIVITIES.length)];
        details = activity.title;
        payload = { type: 'micro_activity', activity };
      }

      if (!payload) return;

      countRef.current += 1;
      lastInterventionTimeRef.current = Date.now();
      setInterventionCount(countRef.current);

      let interventionId = null;
      try {
        const res = await api.createIntervention({
          sessionId,
          lessonId,
          type,
          details,
          attentionStateBefore: attentionState,
        });
        interventionId = res.intervention?._id || null;
      } catch (err) {
        console.error('Failed to log intervention:', err);
      }

      const item = { ...payload, interventionId, timestamp: new Date().toISOString() };
      setActiveIntervention(item);
      setHistory((prev) => [{ type, details, timestamp: item.timestamp }, ...prev]);
    },
    [sessionId, lessonId, quizzes, attentionState, elapsedSec, lessonTextSummaryPoints]
  );

  // Automatic attention monitoring
  useEffect(() => {
    if (!sessionId || abGroup === 'control') return;

    const timer = setInterval(() => {
      if (activeIntervention) return;
      if (attentionState !== 'drifting' && attentionState !== 'disengaged') return;
      if (Date.now() - lastInterventionTimeRef.current < cooldownMs) return;
      triggerIntervention();
    }, 5000);

    return () => clearInterval(timer);
  }, [sessionId, abGroup, activeIntervention, attentionState, triggerIntervention]);

  const closeIntervention = useCallback(
    async (outcome = 'completed', userResponse = '') => {
      if (!activeIntervention) return;
      const current = activeIntervention;
      setActiveIntervention(null);

      if (current.interventionId) {
        try {
          await api.updateIntervention(current.interventionId, {
            outcome,
            userResponse,
            attentionStateAfter: attentionState,
          });
        } catch (err) {
          console.error('Failed to update intervention:', err);
        }
      }
    },
    [activeIntervention, attentionState]
  );

  const submitQuizAnswer = useCallback(
    async (quiz, selectedIndex, openedAt) => {
      if (!sessionId || !lessonId) return null;
      const isCorrect = selectedIndex === quiz.correct;
      const timeTaken = Math.round(((Date.now() - openedAt) / 1000) * 10) / 10;

      try {
        const res = await api.submitQuiz({
          sessionId,
          lessonId,
          question: quiz.question,
          answer: quiz.options[selectedIndex],
          correctAnswer: quiz.options[quiz.correct],
          isCorrect,
          timeTaken,
          triggeredBy: 'adaptation',
        });
        if (onXpChange && res.learner) {
          onXpChange(res.learner, res.xpAwarded);
        }
        if (activeIntervention?.interventionId) {
          await api.updateIntervention(activeIntervention.interventionId, {
            outcome: 'completed',
            userResponse: isCorrect ? 'correct' : 'incorrect',
            attentionStateAfter: attentionState,
          });
        }
        return res;
      } catch (err) {
        console.error('Failed to submit quiz:', err);
        return null;
      }
    },
    [sessionId, lessonId, activeIntervention, attentionState, onXpChange]
  );

  return {
    activeIntervention,
    interventionCount,
    history,
    triggerIntervention,
    closeIntervention,
    submitQuizAnswer,
  };
}
