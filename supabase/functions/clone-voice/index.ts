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
        const formData = await req.formData();
        const audioFile = formData.get('files') as File;
        const name = formData.get('name') as string;
        const description = formData.get('description') as string || `Voice cloned for ${name}`;

        if (!audioFile || !name) {
            throw new Error('Audio file and name are required');
        }

        const appKey = Deno.env.get('ELEVENLABS_API_KEY');
        if (!appKey) throw new Error('ELEVENLABS_API_KEY not configured');

        console.log(`Cloning voice for: ${name}`);

        // Construct FormData for ElevenLabs
        const elFormData = new FormData();
        elFormData.append('name', name);
        elFormData.append('description', description);

        // Pass the file directly. ElevenLabs accepts multiple files but we use one for simplicity here.
        // Convert File to Blob if needed, but Deno FormData usually handles it.
        elFormData.append('files', audioFile);

        const response = await fetch('https://api.elevenlabs.io/v1/voices/add', {
            method: 'POST',
            headers: {
                'xi-api-key': appKey,
                // Start Note: do NOT set Content-Type for FormData, fetch does it with boundary
            },
            body: elFormData,
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`ElevenLabs API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();
        const voiceId = data.voice_id;

        console.log('Voice cloned successfully:', voiceId);

        return new Response(
            JSON.stringify({
                success: true,
                voice_id: voiceId,
                message: 'Voice cloned successfully'
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('Clone Voice error:', error);
        return new Response(
            JSON.stringify({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
