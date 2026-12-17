/* =========================================================
   ESTACIONES HQT — SHARED SUPABASE CLIENT
   Usado por Navidad (index.html), Temática 02 y Temática 03
========================================================= */
window.ESTACIONES_CONFIG = {
  SUPABASE_URL: 'https://jvlheyfmmjamzimqexjv.supabase.co',
  SUPABASE_KEY: 'sb_publishable_Qtc8s3FCumcgasHRpWvNqQ_pYN9tox9',
  ADMIN_EMAIL: 'admin@estaciones.hqt',
  ADMIN_USERNAME: 'ADMIN'
};

window.getSupabaseClient = function getSupabaseClient() {
  if (window._estacionesSupabase) return window._estacionesSupabase;
  if (!window.supabase || !window.supabase.createClient) {
    console.error('Supabase JS SDK no cargó correctamente.');
    return null;
  }
  window._estacionesSupabase = window.supabase.createClient(
    window.ESTACIONES_CONFIG.SUPABASE_URL,
    window.ESTACIONES_CONFIG.SUPABASE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );
  return window._estacionesSupabase;
};
