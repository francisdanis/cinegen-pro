import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Extract video ID from various YouTube URL formats
function extractVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/shorts\/([^&\n?#]+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();

    if (!url) {
      throw new Error('YouTube URL is required');
    }

    const videoId = extractVideoId(url);
    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }

    console.log(`Processing YouTube video: ${videoId}`);

    // Use a public YouTube download API service
    // Note: For production, you'd want to use a proper service or self-hosted solution
    // Options include: cobalt.tools API, yt-dlp on a server, or similar
    
    // Using cobalt.tools API (free, no auth required)
    const cobaltResponse = await fetch('https://api.cobalt.tools/api/json', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: `https://www.youtube.com/watch?v=${videoId}`,
        vCodec: 'h264',
        vQuality: '720',
        aFormat: 'mp3',
        filenamePattern: 'basic',
        isAudioOnly: false,
      }),
    });

    if (!cobaltResponse.ok) {
      const errorText = await cobaltResponse.text();
      console.error('Cobalt API error:', cobaltResponse.status, errorText);
      
      // Fallback: Return video info and let client handle it differently
      return new Response(
        JSON.stringify({
          success: false,
          error: 'YouTube download service unavailable. Please upload a video file instead.',
          videoId,
          fallback: true,
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const cobaltData = await cobaltResponse.json();
    console.log('Cobalt response:', cobaltData);

    if (cobaltData.status === 'error') {
      throw new Error(cobaltData.text || 'Failed to process YouTube video');
    }

    // Get the download URL
    const downloadUrl = cobaltData.url || cobaltData.audio;

    if (!downloadUrl) {
      throw new Error('No download URL returned');
    }

    // Fetch video metadata using oEmbed
    const metadataResponse = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    );
    
    let metadata = { title: 'YouTube Video', thumbnail_url: '' };
    if (metadataResponse.ok) {
      metadata = await metadataResponse.json();
    }

    return new Response(
      JSON.stringify({
        success: true,
        videoId,
        downloadUrl,
        title: metadata.title,
        thumbnailUrl: metadata.thumbnail_url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('YouTube download error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
