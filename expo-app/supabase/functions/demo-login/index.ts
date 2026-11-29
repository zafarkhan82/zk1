// Supabase Edge Function: Anmeldung in ein Demo-Konto (Vorführ-Demo für Sponsoren).
//
// Aufruf aus der App (ohne Anmeldung): supabase.functions.invoke('demo-login', { body: { role } })
//   role: 'kind' | 'eltern' | 'trainer' | 'admin' | 'partner'
// Antwort: { token_hash } → in der App supabase.auth.verifyOtp({ token_hash, type: 'magiclink' }).
// Es werden ausschließlich die festen Demo-Konten (@demo.go4pro.invalid) angemeldet; es geht keine E-Mail raus.
// Benötigt nur die von Supabase bereitgestellten SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = ['https://zafarkhan82.github.io', 'http://localhost:8081', 'http://localhost:8766'];
const DEMO: Record<string, string> = {
  kind: 'kind@demo.go4pro.invalid',
  eltern: 'eltern@demo.go4pro.invalid',
  trainer: 'trainer@demo.go4pro.invalid',
  admin: 'admin@demo.go4pro.invalid',
  partner: 'partner@demo.go4pro.invalid',
};

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Nur POST.' }, 405);

  let role = '';
  try {
    role = String((await req.json())?.role ?? '');
  } catch {
    return json({ error: 'Ungültige Anfrage.' }, 400);
  }
  const email = DEMO[role];
  if (!email) return json({ error: 'Unbekannte Demo-Rolle.' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (error || !data?.properties?.hashed_token) {
    return json({ error: 'Die Demo wird gerade vorbereitet. Bitte gleich nochmal versuchen.' }, 503);
  }
  return json({ token_hash: data.properties.hashed_token, role });
});
