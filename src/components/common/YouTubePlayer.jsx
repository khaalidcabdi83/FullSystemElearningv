import React, { useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { resolveMediaUrl } from '../../utils/formatters';

export function extractYouTubeVideoId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const scheme = parsed.protocol.toLowerCase();
    if (scheme !== 'http:' && scheme !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    let id = null;

    if (host === 'youtu.be' || host === 'www.youtu.be') {
      id = parsed.pathname.replace(/^\/+/, '').split('/')[0] || null;
    } else if (
      [
        'youtube.com',
        'www.youtube.com',
        'm.youtube.com',
        'youtube-nocookie.com',
        'www.youtube-nocookie.com',
      ].includes(host)
    ) {
      if (parsed.pathname === '/watch') {
        id = parsed.searchParams.get('v');
      } else {
        const match = parsed.pathname.match(/^\/(embed|shorts|v)\/([A-Za-z0-9_-]{11})(?:[/?]|$)/);
        id = match ? match[2] : null;
      }
    }

    if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
      return id;
    }
    return null;
  } catch {
    return null;
  }
}

export default function YouTubePlayer({ url, videoId: explicitId = null, title = 'Lesson Video' }) {
  const [loaded, setLoaded] = useState(false);

  const ytId = useMemo(() => {
    if (explicitId && /^[A-Za-z0-9_-]{11}$/.test(String(explicitId))) {
      return String(explicitId);
    }
    return extractYouTubeVideoId(url);
  }, [explicitId, url]);

  if (!url && !ytId) return null;

  // Valid YouTube video -> safe youtube-nocookie embed (NO autoplay)
  if (ytId) {
    const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?rel=0&modestbranding=1`;
    return (
      <div className="relative aspect-video bg-black overflow-hidden">
        {!loaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950 text-slate-300 text-xs font-medium">
            Loading YouTube player...
          </div>
        )}
        <iframe
          src={embedSrc}
          title={title}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  // Allow direct self-hosted/MP4/WebM video files only; block arbitrary unsafe iframe URLs
  const isDirectVideo = /\.(mp4|webm|ogg)(\?|$)/i.test(String(url || ''));
  if (isDirectVideo) {
    return (
      <div className="aspect-video bg-black">
        <video src={resolveMediaUrl(url)} controls className="w-full h-full" />
      </div>
    );
  }

  return (
    <div className="p-6 bg-red-50 dark:bg-red-950/30 border-b border-red-200 dark:border-red-900 flex items-center gap-3 text-xs text-red-700 dark:text-red-300">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>
        Unsupported or unsafe video URL. Please provide a valid YouTube link (youtube.com/watch?v=..., youtu.be/...) or MP4 video.
      </span>
    </div>
  );
}
