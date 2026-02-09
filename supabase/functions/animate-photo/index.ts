import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const { image_url, prompt } = await req.json();

        if (!image_url) {
            throw new Error('Image URL is required');
        }

        const getEnv = (key: string) => {
            const val = Deno.env.get(key);
            if (!val) throw new Error(`${key} is not configured`);
            return val;
        };

        const REPLICATE_API_TOKEN = getEnv('REPLICATE_API_TOKEN');

        console.log(`Animating photo: ${image_url}`);

        // Use Stable Video Diffusion (SVD) or similar image-to-video model
        // Model: stability-ai/stable-video-diffusion:3f0457e4619daac51203dedb472816f3af8d90952c9e663a38da0642150dd367
        const response = await fetch('https://api.replicate.com/v1/predictions', {
            method: 'POST',
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                version: "3f0457e4619daac51203dedb472816f3af8d90952c9e663a38da0642150dd367",
                input: {
                    input_image: image_url,
                    video_length: "14_frames_with_svd_xt", // 2-4 seconds usually
                    sizing_strategy: "maintain_aspect_ratio",
                    frames_per_second: 6,
                    motion_bucket_id: 127, // Higher = more motion
                    cond_aug: 0.02
                }
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Replicate API error: ${response.status} - ${errorText}`);
        }

        const prediction = await response.json();
        console.log('Animation started:', prediction.id);

        // Turn this into a polling loop to return the final URL directly?
        // Or return the prediction ID and let the caller poll? 
        // For consistency with other functions that do async work but return 'success', 
        // we might wait here if it's fast (SVD is reasonably fast ~30s), or return ID.
        // Given generate-video structure, it expects a synchronous-like await or handling status updates.
        // Let's implement polling here to return the final URL, but with a timeout.

        let animResult = prediction;
        const startTime = Date.now();
        while (animResult.status !== 'succeeded' && animResult.status !== 'failed') {
            if (Date.now() - startTime > 120000) throw new Error('Animation timed out (120s)');

            await new Promise(r => setTimeout(r, 2000));
            const pollRes = await fetch(animResult.urls.get, {
                headers: { 'Authorization': `Token ${REPLICATE_API_TOKEN}` }
            });
            animResult = await pollRes.json();
        }

        if (animResult.status === 'failed') {
            throw new Error(`Animation failed: ${animResult.error}`);
        }

        const videoUrl = animResult.output;
        console.log('Animation completed:', videoUrl);

        return new Response(
            JSON.stringify({
                success: true,
                video_url: videoUrl
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('Animation error:', error);
        return new Response(
            JSON.stringify({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
