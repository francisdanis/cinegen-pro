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
        const { tts_url, ambience_type, mic_type } = await req.json();

        if (!tts_url) {
            throw new Error('TTS URL is required');
        }

        // Return early if nothing to do
        if ((!ambience_type || ambience_type === 'none') && (!mic_type || mic_type === 'clean')) {
            return new Response(
                JSON.stringify({ success: true, mixed_url: tts_url }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        const getEnv = (key: string) => {
            const val = Deno.env.get(key);
            if (!val) throw new Error(`${key} is not configured`);
            return val;
        };

        const REPLICATE_API_TOKEN = getEnv('REPLICATE_API_TOKEN');

        // Map ambience types to public audio files (Placeholders for now, user should replace)
        const ambienceMap: Record<string, string> = {
            'office_busy': 'https://storage.googleapis.com/download/storage/v1/b/audio-assets-public/o/office_ambience.mp3?alt=media', // Example placeholder
            'airport_terminal': 'https://storage.googleapis.com/download/storage/v1/b/audio-assets-public/o/airport_ambience.mp3?alt=media',
            'cafe_noise': 'https://storage.googleapis.com/download/storage/v1/b/audio-assets-public/o/cafe_ambience.mp3?alt=media',
            'street_city': 'https://storage.googleapis.com/download/storage/v1/b/audio-assets-public/o/street_traffic.mp3?alt=media',
            'home_kitchen': 'https://storage.googleapis.com/download/storage/v1/b/audio-assets-public/o/fridge_hum.mp3?alt=media',

            // Legacy fallbacks
            'office': 'https://github.com/rafaelreis-hotmart/Audio-Sample-files/raw/master/sample.mp3',
            'airport': 'https://www.soundjay.com/transportation/airport-terminal-ambience-1.mp3',
            'cafe': 'https://www.soundjay.com/human/coffee-shop-chatter-1.mp3',
            'home': 'https://www.soundjay.com/nature/rain-01.mp3'
        };

        const ambienceUrl = ambienceMap[ambience_type];

        // Define FFmpeg filter complex based on mode
        // 0: TTS Input
        // 1: Ambience Input (if exists)

        let ffmpegCmd = '';
        let inputs = `-i ${tts_url}`;

        // Microphone Simulation Filters
        // Phone: Bandpass filter (300-3400Hz) + Compression
        const phoneFilter = "highpass=f=300,lowpass=f=3400,compand=attacks=0:points=-80/-80|-45/-25|-27/-9|0/-7|20/-7:gain=5";
        // Webcam: Room reverb + slight noise (simulated by EQ for now)
        const webcamFilter = "aecho=0.8:0.9:40:0.3,highpass=f=200,lowpass=f=5000";
        // Meeting Room: More echo/reverb
        const meetingFilter = "aecho=0.8:0.88:60:0.4";

        let voiceFilter = "anull"; // Default no-op
        if (mic_type === 'phone_call') voiceFilter = phoneFilter;
        if (mic_type === 'webcam_mic') voiceFilter = webcamFilter;
        if (mic_type === 'meeting_room') voiceFilter = meetingFilter;

        if (ambienceUrl) {
            // Mixing Logic
            inputs += ` -i ${ambienceUrl}`;
            // [0] is voice, [1] is ambience
            // Apply voice filter to [0], reduce volume of [1], then mix
            ffmpegCmd = `${inputs} -filter_complex "[0]${voiceFilter}[voice];[1]volume=0.15[bg];[voice][bg]amix=inputs=2:duration=first" -c:a mp3 output.mp3`;
        } else {
            // Just Filtering Logic
            ffmpegCmd = `${inputs} -filter_complex "[0]${voiceFilter}" -c:a mp3 output.mp3`;
        }

        console.log(`Mixing audio: TTS + ${ambience_type}, Mic: ${mic_type}`);

        const response = await fetch('https://api.replicate.com/v1/predictions', {
            method: 'POST',
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                version: "a0ca202a6327b8221855a9b3a0f3531b9979b008674d82348560cc962d358155", // lucataco/ffmpeg
                input: {
                    input_file: tts_url,
                    input_file_2: ambienceUrl, // Replicate FFmpeg input 2
                    ffmpeg_command: ffmpegCmd,
                    output_filename: "output.mp3"
                }
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Replicate API error: ${response.status} - ${errorText}`);
        }

        const prediction = await response.json();
        console.log('Audio mix started:', prediction.id);

        // Poll for completion with timeout
        let mixResult = prediction;
        const startTime = Date.now();
        while (mixResult.status !== 'succeeded' && mixResult.status !== 'failed') {
            if (Date.now() - startTime > 60000) throw new Error('Audio mixing timed out (60s)');

            await new Promise(r => setTimeout(r, 1000));
            const pollRes = await fetch(mixResult.urls.get, {
                headers: { 'Authorization': `Token ${REPLICATE_API_TOKEN}` }
            });
            mixResult = await pollRes.json();
        }

        if (mixResult.status === 'failed') {
            throw new Error(`Audio mixing failed: ${mixResult.error}`);
        }

        return new Response(
            JSON.stringify({
                success: true,
                mixed_url: mixResult.output
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('Audio mixing error:', error);
        // Fallback to tts_url if we have it in scope, otherwise standard error
        // We can't re-read req.json() here safely, but we extracted tts_url earlier if we passed the first check.
        // However, typescript might complain if tts_url isn't definitely assigned.
        // But since we are inside the try block where tts_url is const, it "should" be available if we reached this point?
        // Actually, tts_url is available in the scope of the try block, but not the catch block if definition failed.
        // But the error could happen before definition.

        return new Response(
            JSON.stringify({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
                // Attempt to fallback if we can, otherwise just fail
                mixed_url: null
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
