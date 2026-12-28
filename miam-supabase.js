/* miam-supabase.js : shared Supabase client for Madrasah I AM.
 *
 * Load order in both HTML pages:
 *   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
 *   <script src="miam-supabase.js"></script>
 *
 * The anon key is designed to be public. Security comes from the RLS
 * policies and functions in supabase-setup.sql, not from hiding this key.
 */

const SUPABASE_URL = 'https://wqaxlaemlslisoogwdci.supabase.co';   // Settings > API
const SUPABASE_ANON_KEY = 'sb_publishable_aq8PIFEqz8VrhTKEYNs57A_p1jm8GoQ';               // Settings > API (anon, public)

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});

const MIAM = {
  sb,

  /* ---------- Registration ---------- */
  async register(p) {
    const { data, error } = await sb.rpc('register_student', {
      p_nama: p.nama,
      p_no_ic: p.noIC,
      p_umur: Number(p.umur),
      p_jantina: p.jantina,
      p_telefon: p.telefon,
      p_emel: p.emel,
      p_negeri: p.negeri,
      p_fakulti: p.fakulti,
      p_yuran: p.yuran
    });
    if (error) throw new Error(error.message);
    return data; // { rujukan, nama, fakulti, yuran }
  },

  /* ---------- Login: email one-time code ---------- */
  async sendCode(email) {
    // shouldCreateUser is true because the auth user is created on first login.
    // Unregistered emails are rejected in verifyCode() and signed out again.
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true }
    });
    if (error) throw new Error(error.message);
  },

  async verifyCode(email, token) {
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw new Error(error.message);

    const { data, error: linkErr } = await sb.rpc('link_student');
    if (linkErr) {
      await sb.auth.signOut();
      throw new Error('NOT_REGISTERED');
    }
    return data; // { nama, rujukan, fakulti }
  },

  async session() {
    const { data } = await sb.auth.getSession();
    return data.session;
  },

  async logout() {
    await sb.auth.signOut();
  },

  /* ---------- Progress ---------- */
  async loadProgress() {
    const { data, error } = await sb.from('progress').select('lesson_id');
    if (error) throw new Error(error.message);
    return data.map(r => r.lesson_id);
  },

  async setComplete(lessonId, done) {
    if (done) {
      const { data: u } = await sb.auth.getUser();
      const { error } = await sb.from('progress')
        .upsert({ user_id: u.user.id, lesson_id: lessonId });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from('progress')
        .delete().eq('lesson_id', lessonId);
      if (error) throw new Error(error.message);
    }
  },

  /* ---------- Quiz logs ---------- */
  async loadQuizLogs() {
    const { data, error } = await sb.from('quiz_logs')
      .select('lesson_id, score, created_at, lang')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data;
  },

  async addQuizLog(lessonId, score, lang) {
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from('quiz_logs')
      .insert({ user_id: u.user.id, lesson_id: lessonId, score, lang });
    if (error) throw new Error(error.message);
  }
};
