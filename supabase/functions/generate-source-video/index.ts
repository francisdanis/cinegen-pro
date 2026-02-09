import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Helper: Delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const { prompt } = await req.json();

        if (!prompt) {
            throw new Error('Prompt is required');
        }

        // Helper to getenv or throw
        const getEnv = (key: string) => {
            const val = Deno.env.get(key);
            if (!val) throw new Error(`${key} is not configured`);
            return val;
        };

        const REPLICATE_API_TOKEN = getEnv('REPLICATE_API_TOKEN');

        // 1. Generate Base Image (SDXL)
        // Enhancing prompt for realism and webcam style
        const enhancedPrompt = `cinematic still, webcam view, 4k, ${prompt}, slightly grainy, natural lighting, looking at camera, mid shot, ultra realistic, professional`;
        const negativePrompt = "cartoon, illustration, animation, drawing, 3d render, distorted face, bad hands, low quality, watermark, text";

        console.log(`[TemplateGen] Generating base image for: "${prompt}"`);

        const imageResponse = await fetch('https://api.replicate.com/v1/predictions', {
            method: 'POST',
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                version: "39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b", // SDXL
                input: {
                    prompt: enhancedPrompt,
                    negative_prompt: negativePrompt,
                    width: 1024,
                    height: 1024,
                    refine: "expert_ensemble_refiner"
                }
            }),
        });

        if (!imageResponse.ok) {
            throw new Error(`SDXL Error: ${await imageResponse.text()}`);
        }

        const imagePrediction = await imageResponse.json();
        let imageUrl = null;

        // Poll for image with proper timeout
        const startTime = Date.now();
        while (!imageUrl) {
            if (Date.now() - startTime > 60000) throw new Error('Image generation timed out (60s)');

            await delay(2000);
            const pollRes = await fetch(imagePrediction.urls.get, {
                headers: { 'Authorization': `Token ${REPLICATE_API_TOKEN}` }
            });
            const status = await pollRes.json();
            if (status.status === 'succeeded') {
                imageUrl = status.output[0];
            } else if (status.status === 'failed') {
                throw new Error('Image generation failed');
            }
        }

        console.log(`[TemplateGen] Image generated: ${imageUrl}`);

        // 2. Animate Image (Stable Video Diffusion - SVD)
        console.log(`[TemplateGen] Animating image...`);

        const videoResponse = await fetch('https://api.replicate.com/v1/predictions', {
            method: 'POST',
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                version: "94f368146050029969634f19b0aa902b70b3e551329584285b5465eebb8495a8", // SVD XT
                input: {
                    input_image: imageUrl,
                    video_length: "25_frames_with_svd_xt",
                    sizing_strategy: "maintain_aspect_ratio",
                    frames_per_second: 6,
                    motion_bucket_id: 127,
                    cond_aug: 0.02
                }
            }),
        });

        if (!videoResponse.ok) {
            throw new Error(`SVD Error: ${await videoResponse.text()}`);
        }

        const videoPrediction = await videoResponse.json();
        let videoUrl = null;

        // Poll for video with proper timeout
        const videoStartTime = Date.now();
        while (!videoUrl) {
            if (Date.now() - videoStartTime > 180000) throw new Error('Video generation timed out (180s)');

            await delay(3000);
            const pollRes = await fetch(videoPrediction.urls.get, {
                headers: { 'Authorization': `Token ${REPLICATE_API_TOKEN}` }
            });
            const status = await pollRes.json();
            if (status.status === 'succeeded') {
                videoUrl = status.output;
            } else if (status.status === 'failed') {
                throw new Error(`Video generation failed: ${status.error}`);
            }
        }

        console.log(`[TemplateGen] Video generated: ${videoUrl}`);

        return new Response(
            JSON.stringify({
                success: true,
                video_url: videoUrl,
                thumbnail_url: imageUrl
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    } catch (error) {
        console.error('[TemplateGen] Error:', error);
        return new Response(
            JSON.stringify({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
