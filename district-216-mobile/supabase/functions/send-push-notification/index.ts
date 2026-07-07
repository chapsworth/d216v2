// supabase/functions/send-push-notification/index.ts
// Sends push notifications via Expo Push API
// Accepts: { user_emails: string[], title: string, body: string, data?: object }
// OR:      { tokens: string[], title: string, body: string, data?: object }
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: string;
  badge?: number;
  channelId?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const {
      user_emails,
      tokens: directTokens,
      title,
      body,
      data,
      badge,
      also_create_notification,
      notification_type,
      action_url,
    } = await req.json();

    if (!title || !body) {
      return new Response(JSON.stringify({ error: 'Missing title or body' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let tokens: string[] = directTokens || [];

    // If user_emails provided, look up push tokens
    if (user_emails?.length > 0 && tokens.length === 0) {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      );

      const { data: tokenRows } = await supabase
        .from('push_tokens')
        .select('token, user_email')
        .in('user_email', user_emails)
        .eq('active', true);

      tokens = (tokenRows || []).map((r: any) => r.token);
    }

    if (tokens.length === 0) {
      return new Response(JSON.stringify({ sent: 0, message: 'No push tokens found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Filter valid Expo push tokens
    const validTokens = tokens.filter((t) => t.startsWith('ExponentPushToken['));

    const messages: PushMessage[] = validTokens.map((token) => ({
      to: token,
      title,
      body,
      data: data || {},
      sound: 'default',
      badge: badge || 1,
      channelId: 'default',
    }));

    // Send via Expo Push API (batch of 100)
    const results: any[] = [];
    for (let i = 0; i < messages.length; i += 100) {
      const batch = messages.slice(i, i + 100);
      const resp = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(batch),
      });
      const result = await resp.json();
      results.push(result);
    }

    // Optionally create in-app notifications too
    if (also_create_notification && user_emails?.length > 0) {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      );

      const notifRows = user_emails.map((email: string) => ({
        user_email: email,
        title,
        message: body,
        type: notification_type || 'general',
        action_url: action_url || null,
      }));

      await supabase.from('notifications').insert(notifRows);
    }

    return new Response(
      JSON.stringify({ sent: validTokens.length, results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
