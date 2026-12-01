import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://impasto-d-desk.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Accesso non autorizzato." }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Configurazione server incompleta." }, 500);
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user || userData.user.is_anonymous) return json({ error: "Devi accedere con un account amministratore." }, 401);
  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const restaurantId = "b97fd325-ac91-4226-ba30-217b89073855";
  const { data: caller, error: callerError } = await adminClient.from("profiles").select("role, restaurant_id").eq("id", userData.user.id).maybeSingle();
  if (callerError) return json({ error: "Impossibile verificare i permessi." }, 500);
  if (caller?.role !== "admin" || caller.restaurant_id !== restaurantId) return json({ error: "Solo un amministratore può invitare altri amministratori." }, 403);
  let body: { email?: string; display_name?: string };
  try { body = await req.json(); } catch { return json({ error: "Richiesta non valida." }, 400); }
  const email = String(body.email ?? "").trim().toLowerCase();
  const displayName = String(body.display_name ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName || displayName.length > 120) return json({ error: "Inserisci nome e un indirizzo email valido." }, 400);
  const { data: invited, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, { data: { display_name: displayName, requested_role: "admin" }, redirectTo: "https://impasto-d-desk.vercel.app" });
  if (inviteError || !invited.user) return json({ error: inviteError?.message ?? "Non è stato possibile inviare l’invito." }, 400);
  const { error: insertError } = await adminClient.from("profiles").insert({ id: invited.user.id, restaurant_id: restaurantId, display_name: displayName, role: "admin" });
  if (insertError) { await adminClient.auth.admin.deleteUser(invited.user.id); return json({ error: "Invito non completato: " + insertError.message }, 500); }
  return json({ ok: true, email });
});
