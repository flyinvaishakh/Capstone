const API_BASE = '/api';

export function getStoredToken() {
  return localStorage.getItem('neurolearn_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('neurolearn_token', token);
  } else {
    localStorage.removeItem('neurolearn_token');
  }
}

export async function apiRequest(endpoint, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  demoLogin: (role = 'student') =>
    apiRequest('/auth/demo', { method: 'POST', body: JSON.stringify({ role }) }),
  getMe: () => apiRequest('/auth/me'),
  giveConsent: () => apiRequest('/auth/consent', { method: 'POST' }),
  setAbGroup: (abGroup) =>
    apiRequest('/auth/ab-group', { method: 'PATCH', body: JSON.stringify({ abGroup }) }),
  syncXp: (xpDelta, streak) =>
    apiRequest('/auth/xp', { method: 'POST', body: JSON.stringify({ xpDelta, streak }) }),
  completeLesson: (lessonId) =>
    apiRequest('/auth/complete-lesson', { method: 'POST', body: JSON.stringify({ lessonId }) }),
  exportData: () => apiRequest('/auth/export'),
  deleteTrackingData: () => apiRequest('/auth/tracking-data', { method: 'DELETE' }),

  // Courses & Lessons
  getCourses: () => apiRequest('/courses'),
  createCourse: (payload) =>
    apiRequest('/courses', { method: 'POST', body: JSON.stringify(payload) }),
  createLesson: (courseId, payload) =>
    apiRequest(`/courses/${courseId}/lessons`, { method: 'POST', body: JSON.stringify(payload) }),
  getLesson: (lessonId) => apiRequest(`/lesson/${lessonId}`),

  // Sessions & Telemetry
  startSession: (lessonId, abGroup) =>
    apiRequest('/sessions/start', { method: 'POST', body: JSON.stringify({ lessonId, abGroup }) }),
  endSession: (sessionId, maxScrollDepth) =>
    apiRequest(`/session/${sessionId}/end`, {
      method: 'POST',
      body: JSON.stringify({ maxScrollDepth }),
    }),
  sendInteractions: (sessionId, events) =>
    apiRequest('/interactions', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId, events }),
    }),
  predictAttention: (payload) =>
    apiRequest('/predict', { method: 'POST', body: JSON.stringify(payload) }),
  getModelInfo: () => apiRequest('/model/info'),

  // Interventions & Quizzes
  createIntervention: (payload) =>
    apiRequest('/interventions', { method: 'POST', body: JSON.stringify(payload) }),
  updateIntervention: (id, payload) =>
    apiRequest(`/interventions/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  submitQuiz: (payload) =>
    apiRequest('/quizzes/submit', { method: 'POST', body: JSON.stringify(payload) }),

  // Dashboard & Evaluation
  getDashboardOverview: () => apiRequest('/dashboard/overview'),
  getPrivacySettings: () => apiRequest('/dashboard/privacy/settings'),
  purgeOldData: (days = 30) =>
    apiRequest('/dashboard/privacy/purge', { method: 'POST', body: JSON.stringify({ days }) }),
  getEvaluation: () => apiRequest('/dashboard/evaluation'),
};
