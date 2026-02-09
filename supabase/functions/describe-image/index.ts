import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
    // Handle CORS
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const { image_url } = await req.json();

        if (!image_url) {
            throw new Error('image_url is required');
        }

        const REPLICATE_API_KEY = Deno.env.get('REPLICATE_API_KEY');
        if (!REPLICATE_API_KEY) {
            throw new Error('REPLICATE_API_KEY is not configured');
        }

        console.log('[Describe Image] Analyzing:', image_url);

        // Using LLaVA-1.5-13b via Replicate (yorickvp/llava-13b) or similar
        // We'll use a reliable model version for LLaVA
        // model: yorickvp/llava-13b:b5f6212d032508382d61ff00469dd1d608d34f257b4fb9b71a2e7c4847e92823
        // Or simpler: salesforce/blip:2e1dddc8621f72155f24cf2e0adbde548458d3cab9f00c0139eea840d0ac4746

        // Let's use LLaVA for better detail
        const response = await fetch("https://api.replicate.com/v1/predictions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${REPLICATE_API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                version: "b5f6212d032508382d61ff00469dd1d608d34f257b4fb9b71a2e7c4847e92823", // LLaVA 13b
                input: {
                    image: image_url,
                    prompt: "Describe this image in detail for a video generation prompt. Focus on the person, their clothing, the setting, lighting, and any action. Be concise, comma separated.",
                    top_p: 1,
                    max_tokens: 1024,
                    temperature: 0.2
                }
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Replicate error: ${response.status} - ${errorText}`);
        }

        const prediction = await response.json();
        console.log('[Describe Image] Prediction started:', prediction.id);

        // Poll for completion
        let description = null;
        let attempts = 0;
        const maxAttempts = 30; // 30 * 2s = 60s timeout

        while (attempts < maxAttempts) {
            const statusRes = await fetch(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
                headers: { "Authorization": `Bearer ${REPLICATE_API_KEY}` }
            });

            const status = await statusRes.json();

            if (status.status === 'succeeded') {
                // LLaVA often returns an array of strings or a single string
                description = Array.isArray(status.output) ? status.output.join('').trim() : status.output;
                break;
            }

            if (status.status === 'failed') {
                throw new Error('Image analysis failed');
            }

            await new Promise(resolve => setTimeout(resolve, 2000));
            attempts++;
        }

        if (!description) {
            throw new Error('Image analysis timed out');
        }

        console.log('[Describe Image] Description:', description);

        return new Response(
            JSON.stringify({ success: true, description }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('[Describe Image] Error:', error);
        return new Response(
            JSON.stringify({ success: false, error: error.message }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
