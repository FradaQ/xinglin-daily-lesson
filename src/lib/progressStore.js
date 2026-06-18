import { isSupabaseConfigured, supabase } from './supabaseClient';

const STORAGE_KEY = 'xinglin-progress-v1';

export function readLocalProgress(createInitialProgress) {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return createInitialProgress();
    return JSON.parse(stored);
  } catch {
    return createInitialProgress();
  }
}

export function writeLocalProgress(progress) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

export async function getCurrentSession() {
  if (!isSupabaseConfigured) return { session: null, user: null };
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return { session: data.session, user: data.session?.user ?? null };
}

export function onAuthStateChange(callback) {
  if (!isSupabaseConfigured) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback({ session, user: session?.user ?? null });
  });
  return () => data.subscription.unsubscribe();
}

export async function signInWithEmail(email) {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw error;
}

export async function signOut() {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function loadRemoteProgress(userId) {
  if (!isSupabaseConfigured || !userId) return null;
  const { data, error } = await supabase
    .from('user_course_progress')
    .select('progress')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data?.progress ?? null;
}

export async function saveRemoteProgress(userId, progress) {
  if (!isSupabaseConfigured || !userId) return;
  const { error } = await supabase.from('user_course_progress').upsert({
    user_id: userId,
    progress,
    updated_at: new Date().toISOString(),
  });

  if (error) throw error;
}

export async function recordQuestionAttempt(userId, attempt) {
  if (!isSupabaseConfigured || !userId) return;
  const { error } = await supabase.from('user_question_attempts').insert({
    user_id: userId,
    question_id: attempt.questionId,
    lesson_id: attempt.lessonId,
    selected_answer: attempt.selectedAnswer,
    is_correct: attempt.isCorrect,
  });

  if (error) throw error;
}

export async function submitFeedback(userId, feedback) {
  if (!isSupabaseConfigured || !userId) {
    throw new Error('Sign in before submitting feedback.');
  }

  const { error } = await supabase.from('user_feedback').insert({
    user_id: userId,
    category: feedback.category,
    message: feedback.message,
    page_context: feedback.pageContext,
  });

  if (error) throw error;
}

export { isSupabaseConfigured, STORAGE_KEY };
