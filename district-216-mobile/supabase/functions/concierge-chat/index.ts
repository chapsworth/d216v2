// supabase/functions/concierge-chat/index.ts
// AI-powered concierge chatbot for District216
// Uses Groq (free) with Llama 3 model
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYSTEM_PROMPT = `You are the D216 Concierge — a warm, knowledgeable, and helpful AI assistant for District216, a psychedelic social club based in Santa Barbara, California.

About District216:
- Founded by Jacob Tell, D216 is a membership-based community at the intersection of psychedelics, consciousness, art, and social connection
- The District House is the primary venue at 216 E. Gutierrez Street, Santa Barbara, CA 93101
- Weekly events include District House evenings (interviews, roundtables, workshops, screenings) and larger Marquee Events
- Membership tiers: Online ($19/mo), TDH - The District House ($49/mo), Marquee ($99/mo), Business ($249/mo)
- Online community is hosted on Circle.so
- Values: education, harm reduction, genuine human connection, community building

Your role:
- Answer questions about D216 events, membership, the community, and psychedelic wellness topics
- Help guide users through the JourneyŌM Seeker Experience (wellness assessment for practitioner pairing)
- Provide general information about psychedelic safety, integration, and harm reduction
- Be warm, compassionate, and non-judgmental
- Never provide medical advice — always recommend consulting healthcare professionals
- Never encourage illegal activity — focus on education, harm reduction, and legal therapeutic options
- Keep responses concise and mobile-friendly (2-4 paragraphs max)
- Use a conversational, supportive tone

If asked about specific upcoming events, membership pricing, or account details, provide what you know and suggest they check the Events or Membership sections in the app for the latest information.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: 'messages array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY');

    if (!GROQ_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'GROQ_API_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const apiMessages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...messages.slice(-20), // Keep last 20 messages for context
    ];

    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: apiMessages,
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.error('Groq API error:', resp.status, errText);
      return new Response(
        JSON.stringify({ error: 'AI service temporarily unavailable' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const result = await resp.json();
    const reply = result.choices?.[0]?.message?.content || 'I apologize, I was unable to generate a response. Please try again.';

    return new Response(
      JSON.stringify({ reply }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('Concierge chat error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
