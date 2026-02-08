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

    // List of cobalt instances to try
    // Note: Public cobalt APIs have anti-bot protection (Cloudflare)
    // and may not work reliably from server-side requests
    const cobaltInstances = [
      {
        url: 'https://api.cobalt.tools/',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
      },
    ];

    for (const instance of cobaltInstances) {
      try {
        console.log(`Trying cobalt instance: ${instance.url}`);
        
        const cobaltResponse = await fetch(instance.url, {
          method: 'POST',
          headers: instance.headers,
          body: JSON.stringify({
            url: `https://www.youtube.com/watch?v=${videoId}`,
            videoQuality: '720',
            filenameStyle: 'basic',
            downloadMode: 'auto',
          }),
        });

        console.log(`Response status: ${cobaltResponse.status}`);

        if (cobaltResponse.ok) {
          const data = await cobaltResponse.json();
          console.log('Cobalt response:', JSON.stringify(data));

          // Handle different response statuses
          if (data.status === 'tunnel' || data.status === 'redirect' || data.status === 'stream') {
            const downloadUrl = data.url;
            
            if (downloadUrl) {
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
            }
          }

          // Handle picker response (multiple options)
          if (data.status === 'picker' && data.picker?.length > 0) {
            const videoOption = data.picker.find((p: { type?: string }) => p.type === 'video') || data.picker[0];
            if (videoOption?.url) {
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
                  downloadUrl: videoOption.url,
                  title: metadata.title,
                  thumbnailUrl: metadata.thumbnail_url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
          }
          
          if (data.status === 'error') {
            console.error('Cobalt error:', data.error?.code, data.error?.context?.service);
          }
        } else {
          const errorText = await cobaltResponse.text();
          console.error(`Instance failed with status ${cobaltResponse.status}:`, errorText);
        }
      } catch (instanceError) {
        console.error(`Instance ${instance.url} failed:`, instanceError);
      }
    }

    // All instances failed - return helpful message with video info
    const metadataResponse = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    );
    
    let metadata = { title: 'YouTube Video', thumbnail_url: '' };
    if (metadataResponse.ok) {
      metadata = await metadataResponse.json();
    }

    return new Response(
      JSON.stringify({
        success: false,
        error: 'YouTube download service is currently unavailable. Please download the video manually and upload it.',
        videoId,
        title: metadata.title,
        thumbnailUrl: metadata.thumbnail_url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
        fallback: true,
        // Provide manual download instructions
        manualDownloadUrl: `https://cobalt.tools/?url=https://www.youtube.com/watch?v=${videoId}`,
      }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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