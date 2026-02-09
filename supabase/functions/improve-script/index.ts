import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        // Helper to getenv or throw
        const getEnv = (key: string) => {
            const val = Deno.env.get(key);
            if (!val) throw new Error(`${key} is not configured`);
            return val;
        };

        const { text, type } = await req.json();

        if (!text) {
            throw new Error('Text is required');
        }

        const OPENAI_API_KEY = getEnv('OPENAI_API_KEY');

        const systemPrompt = type === 'meeting'
            ? "You are an expert scriptwriter for corporate meetings. Rewrite the following text to sound professional, clear, and engaging, suitable for a business context. Keep it natural but polished."
            : "You are an expert scriptwriter. Rewrite the following text to sound more natural, engaging, and professional for a video voiceover. Maintain the original meaning but improve the flow.";

        console.log(`Improving script (${type || 'general'}): "${text.substring(0, 50)}..."`);

        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'gpt-3.5-turbo',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: text }
                ],
                temperature: 0.7,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('OpenAI API error:', response.status, errorText);
            throw new Error(`OpenAI API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();
        const improvedText = data.choices[0].message.content.trim();

        return new Response(
            JSON.stringify({
                success: true,
                improved_text: improvedText,
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('Script improvement error:', error);
        return new Response(
            JSON.stringify({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
