// supabase/functions/admin-setup/index.ts
// One-time setup: confirms email & promotes user to admin role
// Mode 1: POST { email, password } — sign up + auto-confirm + make admin (no JWT needed)
// Mode 2: Call with valid JWT — promotes authenticated user to admin
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Parse body if present
    let body: any = {};
    try { body = await req.json(); } catch { /* no body */ }

    // Mode 1: email + password provided — create/confirm user via admin API
    if (body?.email && body?.password) {
      const email = body.email.toLowerCase().trim();
      const password = body.password;
      const fullName = body.full_name || email;

      // Check if user already exists in auth
      const { data: { users: existingUsers } } = await adminClient.auth.admin.listUsers();
      const existingAuth = existingUsers?.find((u: any) => u.email?.toLowerCase() === email);

      let userId: string;
      if (existingAuth) {
        // Auto-confirm existing user
        await adminClient.auth.admin.updateUserById(existingAuth.id, {
          email_confirm: true,
          password: password,
        });
        userId = existingAuth.id;
        console.log(`Confirmed existing auth user: ${email}`);
      } else {
        // Create new user with auto-confirm
        const { data: newUser, error: createErr } = await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });
        if (createErr || !newUser?.user) {
          return new Response(JSON.stringify({ error: 'Failed to create auth user', details: createErr?.message }), {
            status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        userId = newUser.user.id;
        console.log(`Created new auth user: ${email} (${userId})`);
      }

      // Upsert into public.profiles as admin
      const { data: existingRow } = await adminClient.from('users').select('id').eq('id', userId).maybeSingle();
      if (existingRow) {
        await adminClient.from('users').update({ role: 'admin', full_name: fullName }).eq('id', userId);
      } else {
        await adminClient.from('users').insert({ id: userId, email, full_name: fullName, role: 'admin' });
      }

      // Sign in to return a session
      const { data: session, error: signInErr } = await adminClient.auth.admin.generateLink({
        type: 'magiclink',
        email,
      });

      return new Response(JSON.stringify({
        success: true,
        message: `Admin account ready for ${email}. You can now log in.`,
        user_id: userId,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Mode 2: JWT-based — promote currently authenticated user
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Not authenticated. Pass { email, password } to create admin or include JWT.', details: authErr?.message }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: existing } = await adminClient.from('users').select('*').eq('id', user.id).maybeSingle();
    if (existing) {
      await adminClient.from('users').update({ role: 'admin' }).eq('id', user.id);
      return new Response(JSON.stringify({
        success: true, message: `Updated ${user.email} to admin`, previous_role: existing.role,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    } else {
      await adminClient.from('users').insert({
        id: user.id, email: user.email,
        full_name: user.user_metadata?.full_name || user.email, role: 'admin',
      });
      return new Response(JSON.stringify({
        success: true, message: `Created admin user for ${user.email}`, created: true,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
