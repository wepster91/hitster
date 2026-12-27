import { useState } from 'react';

const SOURCE_LABEL = { iTunes: 'iTunes', MusicBrainz: 'MusicBrainz', Spotify: 'Spotify', Manual: 'Handmatig', Import: 'Import' };

export default function SongTable({ songs, selected, onSelect, onChange, onRemove, onRelookup, onRetry, onApple }) {
  const [filter, setFilter] = useState('all');
  const rows = songs
    .map((song, i) => ({ song, i }))
    .filter(({ song }) => filter === 'all' || (filter === 'noyear' && !Number.isFinite(song.year) && song.status !== 'loading'));

  const missing = songs.filter((s) => s.status === 'ok' && !Number.isFinite(s.year)).length;

  return (
    <div className="table-wrap">
      <div className="table-tools">
        <div className="segmented small">
          <button type="button" className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
            Alle ({songs.length})
          </button>
          <button type="button" className={filter === 'noyear' ? 'on' : ''} onClick={() => setFilter('noyear')}>
            Zonder jaar ({missing})
          </button>
        </div>
      </div>
      <table className="songs">
        <thead>
          <tr>
            <th className="num">#</th>
            <th />
            <th>Artiest</th>
            <th>Titel</th>
            <th className="year">Jaar</th>
            <th>Bron</th>
            <th className="actions-h">Links</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ song, i }) => (
            <tr
              key={song.id}
              className={[i === selected ? 'selected' : '', song.status !== 'ok' ? song.status : '', !Number.isFinite(song.year) && song.status === 'ok' ? 'noyear' : '']
                .join(' ')
                .trim()}
              onClick={() => onSelect(i)}
            >
              <td className="num" title={song.sku ? `${song.sku} / ${song.cardNumber}` : ''}>{song.cardNumber || i + 1}</td>
              <td className="cover">{song.image ? <img src={song.image} alt="" loading="lazy" /> : <span />}</td>
              {song.status === 'loading' ? (
                <td colSpan={4} className="muted">
                  <span className="spinner" /> Ophalen… <code>{song.id}</code>
                </td>
              ) : song.status === 'error' ? (
                <td colSpan={4} className="error-cell">
                  {song.error || 'Mislukt'} <code>{song.link}</code>
                </td>
              ) : (
                <>
                  <td>
                    <input value={song.artist} onChange={(e) => onChange(i, { artist: e.target.value })} />
                  </td>
                  <td>
                    <input value={song.name} onChange={(e) => onChange(i, { name: e.target.value })} title={song.originalName || ''} />
                  </td>
                  <td className="year">
                    <input
                      type="number"
                      min={1900}
                      max={2100}
                      placeholder="????"
                      value={Number.isFinite(song.year) ? song.year : ''}
                      onChange={(e) => {
                        const v = e.target.value === '' ? null : Number.parseInt(e.target.value, 10);
                        onChange(i, { year: Number.isFinite(v) ? v : null, yearSource: 'Manual' });
                      }}
                    />
                  </td>
                  <td className="source">
                    <span className={`badge ${song.yearSource || 'none'}`}>{SOURCE_LABEL[song.yearSource] || '—'}</span>
                    {song.spotifyYear && song.spotifyYear !== song.year && (
                      <small className="muted" title="Jaar volgens Spotify (vaak remaster)">
                        Spotify: {song.spotifyYear}
                      </small>
                    )}
                  </td>
                </>
              )}
              <td className="actions" onClick={(e) => e.stopPropagation()}>
                {song.status === 'ok' && (
                  <button type="button" className="icon" title="Jaartal opnieuw opzoeken" onClick={() => onRelookup(i)} disabled={song.looking}>
                    {song.looking ? <span className="spinner" /> : '↻'}
                  </button>
                )}
                {song.status === 'error' && (
                  <button type="button" className="icon" title="Opnieuw proberen" onClick={() => onRetry(i)}>
                    ↻
                  </button>
                )}
                {song.link && (
                  <a className="icon svc spotify" href={song.link} target="_blank" rel="noreferrer" title="Openen in Spotify">
                    S
                  </a>
                )}
                {song.status === 'ok' &&
                  (song.appleLink ? (
                    <a
                      className="icon svc apple"
                      href={song.appleLink}
                      target="_blank"
                      rel="noreferrer"
                      title="Openen in Apple Music (Shift+klik om te wijzigen)"
                      onClick={(e) => {
                        if (e.shiftKey) {
                          e.preventDefault();
                          onApple(i, true);
                        }
                      }}
                    >
                      ♫
                    </a>
                  ) : (
                    <button type="button" className="icon svc apple missing" title="Apple Music-link zoeken of plakken" onClick={() => onApple(i)} disabled={song.appleLooking}>
                      {song.appleLooking ? <span className="spinner" /> : '♫'}
                    </button>
                  ))}
                <button type="button" className="icon" title="Verwijderen" onClick={() => onRemove(i)}>
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
