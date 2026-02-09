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
        const { video_url, visual_style } = await req.json();

        if (!video_url) {
            throw new Error('Video URL is required');
        }

        if (!visual_style || visual_style === 'clean') {
            return new Response(
                JSON.stringify({ success: true, processed_url: video_url }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        const getEnv = (key: string) => {
            const val = Deno.env.get(key);
            if (!val) throw new Error(`${key} is not configured`);
            return val;
        };

        const REPLICATE_API_TOKEN = getEnv('REPLICATE_API_TOKEN');

        // Determine ffmpeg filter based on style
        let ffmpegFilter = "";
        if (visual_style === 'grainy_webcam') {
            // Add digital noise and slight blur for webcam look
            ffmpegFilter = "noise=alls=10:allf=t+u,eq=saturation=0.9";
        } else if (visual_style === 'security_cam') {
            // Low framerate, monochrome, timestamp
            ffmpegFilter = "fps=10,hue=s=0,drawtext=text='%{localtime}':fontcolor=white:fontsize=24:x=10:y=10";
        }

        console.log(`Applying visual effects: ${visual_style}`);

        const response = await fetch('https://api.replicate.com/v1/predictions', {
            method: 'POST',
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                version: "a0ca202a6327b8221855a9b3a0f3531b9979b008674d82348560cc962d358155", // lucataco/ffmpeg
                input: {
                    task: "convert_input_to_output_filename",
                    input_file: video_url,
                    ffmpeg_command: `-i ${video_url} -vf "${ffmpegFilter}" -c:a copy output.mp4`,
                    output_filename: "output.mp4"
                }
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Replicate API error: ${response.status} - ${errorText}`);
        }

        const prediction = await response.json();
        console.log('Visual effects started:', prediction.id);

        // Poll for completion with timeout
        let result = prediction;
        const startTime = Date.now();
        while (result.status !== 'succeeded' && result.status !== 'failed') {
            if (Date.now() - startTime > 120000) throw new Error('Visual effects timed out (120s)');

            await new Promise(r => setTimeout(r, 2000)); // Wait 2s between polls
            const pollRes = await fetch(result.urls.get, {
                headers: { 'Authorization': `Token ${REPLICATE_API_TOKEN}` }
            });
            result = await pollRes.json();
        }

        if (result.status === 'failed') {
            throw new Error(`Visual effects failed: ${result.error}`);
        }

        return new Response(
            JSON.stringify({
                success: true,
                processed_url: result.output
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('Visual effects error:', error);
        return new Response(
            JSON.stringify({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
                // Fallback to original URL
                processed_url: video_url
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
