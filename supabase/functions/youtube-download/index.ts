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

// Try to get a working download URL from multiple sources
async function tryDownloadFromCobalt(videoId: string): Promise<{ url?: string; error?: string }> {
  // Multiple Cobalt API instances to try
  const cobaltInstances = [
    { 
      url: 'https://api.cobalt.tools/', 
      version: 'v10',
      headers: { 
        'Accept': 'application/json', 
        'Content-Type': 'application/json' 
      } 
    },
    { 
      url: 'https://cobalt-api.hyper.lol/', 
      version: 'v10',
      headers: { 
        'Accept': 'application/json', 
        'Content-Type': 'application/json' 
      } 
    },
    { 
      url: 'https://co.wuk.sh/api/json', 
      version: 'v7',
      headers: { 
        'Accept': 'application/json', 
        'Content-Type': 'application/json' 
      } 
    },
  ];

  const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
  
  for (const instance of cobaltInstances) {
    try {
      console.log(`Trying Cobalt instance: ${instance.url} (${instance.version})`);
      
      let body: Record<string, unknown>;
      
      if (instance.version === 'v10') {
        body = {
          url: youtubeUrl,
          videoQuality: '720',
          filenameStyle: 'basic',
          downloadMode: 'auto',
        };
      } else {
        // Legacy v7 format
        body = {
          url: youtubeUrl,
          vQuality: '720',
          filenamePattern: 'basic',
          isAudioOnly: false,
        };
      }
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout
      
      const response = await fetch(instance.url, {
        method: 'POST',
        headers: instance.headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);

      console.log(`Response status from ${instance.url}: ${response.status}`);

      if (response.ok) {
        const data = await response.json();
        console.log(`Cobalt response:`, JSON.stringify(data).substring(0, 500));

        // v10 format responses
        if (data.status === 'tunnel' || data.status === 'redirect' || data.status === 'stream') {
          if (data.url) {
            return { url: data.url };
          }
        }
        
        // v10 picker response
        if (data.status === 'picker' && Array.isArray(data.picker) && data.picker.length > 0) {
          const videoOption = data.picker.find((p: { type?: string }) => p.type === 'video') || data.picker[0];
          if (videoOption?.url) {
            return { url: videoOption.url };
          }
        }

        // v7 format response
        if (data.status === 'stream' || data.status === 'redirect') {
          if (data.url) {
            return { url: data.url };
          }
        }
        
        // v7 picker
        if (data.status === 'picker' && Array.isArray(data.urls) && data.urls.length > 0) {
          return { url: data.urls[0].url };
        }

        if (data.status === 'error') {
          console.error(`Cobalt error from ${instance.url}:`, data.error || data.text);
        }
      } else {
        const errorText = await response.text();
        console.error(`Instance ${instance.url} failed (${response.status}):`, errorText.substring(0, 200));
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      console.error(`Instance ${instance.url} exception:`, errorMsg);
    }
  }
  
  return { error: 'All Cobalt instances failed' };
}

// Alternative: Use yt-dlp via a public API wrapper
async function tryYtDlpApi(videoId: string): Promise<{ url?: string; title?: string; error?: string }> {
  const apis = [
    {
      name: 'yt-download.org',
      url: `https://api.vevioz.com/api/button/videos/${videoId}`,
      parse: async (response: Response) => {
        const html = await response.text();
        // Extract direct download links from the response
        const mp4Match = html.match(/href="([^"]+\.mp4[^"]*)"/);
        if (mp4Match) {
          return { url: mp4Match[1] };
        }
        return null;
      }
    },
  ];

  for (const api of apis) {
    try {
      console.log(`Trying alternative API: ${api.name}`);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const response = await fetch(api.url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        }
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const result = await api.parse(response);
        if (result?.url) {
          console.log(`Success from ${api.name}`);
          return result;
        }
      }
    } catch (err) {
      console.error(`API ${api.name} failed:`, err instanceof Error ? err.message : err);
    }
  }
  
  return { error: 'All alternative APIs failed' };
}

// Get video metadata from YouTube oEmbed
async function getVideoMetadata(videoId: string): Promise<{ title: string; thumbnail_url: string }> {
  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    );
    
    if (response.ok) {
      return await response.json();
    }
  } catch (err) {
    console.error('Failed to fetch metadata:', err);
  }
  
  return {
    title: 'YouTube Video',
    thumbnail_url: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
  };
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

    console.log(`=== Processing YouTube video: ${videoId} ===`);

    // Get metadata first (for title/thumbnail regardless of download success)
    const metadata = await getVideoMetadata(videoId);
    console.log(`Video title: ${metadata.title}`);

    // Try Cobalt instances first
    const cobaltResult = await tryDownloadFromCobalt(videoId);
    
    if (cobaltResult.url) {
      console.log(`✓ Got download URL from Cobalt`);
      return new Response(
        JSON.stringify({
          success: true,
          videoId,
          downloadUrl: cobaltResult.url,
          title: metadata.title,
          thumbnailUrl: metadata.thumbnail_url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log('Cobalt failed, trying alternative APIs...');
    
    // Try alternative APIs
    const altResult = await tryYtDlpApi(videoId);
    
    if (altResult.url) {
      console.log(`✓ Got download URL from alternative API`);
      return new Response(
        JSON.stringify({
          success: true,
          videoId,
          downloadUrl: altResult.url,
          title: altResult.title || metadata.title,
          thumbnailUrl: metadata.thumbnail_url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // All methods failed - return helpful response
    console.log('All download methods failed');
    
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Unable to download this video automatically. Please download manually and upload.',
        videoId,
        title: metadata.title,
        thumbnailUrl: metadata.thumbnail_url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
        fallback: true,
        manualDownloadUrl: `https://cobalt.tools/?url=https://www.youtube.com/watch?v=${videoId}`,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
