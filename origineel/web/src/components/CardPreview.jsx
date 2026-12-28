import { useEffect, useRef } from 'react';
import { renderQrSide, renderSolutionSide } from '../render.js';
import { ensureFont } from '../fonts.js';

const PLACEHOLDER = {
  id: 'demo',
  status: 'ok',
  link: 'https://open.spotify.com/track/4PTG3Z6ehGkBFwjybzWkR8',
  name: 'Never Gonna Give You Up',
  artist: 'Rick Astley',
  year: 1987,
};

export default function CardPreview({ song, years, settings }) {
  const qrRef = useRef();
  const solRef = useRef();
  const s = song && song.status === 'ok' ? song : PLACEHOLDER;

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      await ensureFont(settings.font);
      if (cancelled) return;
      const pool = years.length ? years : [1970, 1987, 2000, 2015];
      await renderQrSide(qrRef.current, s, settings, 700);
      if (!cancelled) await renderSolutionSide(solRef.current, s, pool, settings, 700);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [s, years, settings]);

  return (
    <div className="preview">
      <div className="faces">
        <figure>
          <canvas ref={qrRef} />
          <figcaption>Voorkant</figcaption>
        </figure>
        <figure>
          <canvas ref={solRef} />
          <figcaption>Achterkant</figcaption>
        </figure>
      </div>
      <p className="preview-caption">
        {song ? (
          <>
            <strong>{s.artist}</strong> — {s.name}
          </>
        ) : (
          'Voorbeeldkaart — klik straks op een nummer in de lijst'
        )}
      </p>
    </div>
  );
}
