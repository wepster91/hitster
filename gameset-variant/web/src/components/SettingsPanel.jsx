import { useState } from 'react';
import { Toggle, Slider, Select, ColorField, ColorList, ImageField, Segmented, Field } from './Controls.jsx';
import { DEFAULT_SETTINGS, FONT_CHOICES, QR_TITLE_POSITIONS, SOL_TITLE_POSITIONS } from '../settings.js';
import { pageLayout, buildCalibrationPdf } from '../pdf.js';

const TABS = { global: 'Algemeen', qr: 'Voorkant', sol: 'Achterkant' };

export default function SettingsPanel({ s, set, creds, setCreds, apiConfigured }) {
  const [tab, setTab] = useState('global');
  const up = (k) => (v) => set({ ...s, [k]: v });
  const customFont = !FONT_CHOICES.includes(s.font);
  const L = pageLayout(s);

  return (
    <aside className="settings">
      <div className="settings-head">
        <h2>Instellingen</h2>
        <button
          type="button"
          className="ghost small"
          onClick={() => confirm('Alle instellingen terugzetten naar standaard?') && set({ ...DEFAULT_SETTINGS })}
        >
          Reset
        </button>
      </div>
      <Segmented value={tab} options={TABS} onChange={setTab} />

      {tab === 'global' && (
        <div className="group">
          <h3>QR-code opent</h3>
          <Segmented value={s.qrTarget} options={{ hitster: 'Hitster', spotify: 'Spotify', apple: 'Apple Music' }} onChange={up('qrTarget')} />
          <p className="muted small">
            {s.qrTarget === 'apple'
              ? 'Nummers zonder Apple Music-link krijgen een Spotify-QR. Ontbrekende links zoek je op bij stap 2.'
              : s.qrTarget === 'hitster'
                ? 'Originele Hitster-link: http://www.hitstergame.com/nl/[SKU]/[kaartnummer]. Nummers zonder SKU of kaartnummer krijgen een Spotify-QR.'
                : 'De QR-code opent het nummer in Spotify.'}
          </p>

          <h3>Print</h3>
          <Toggle label="Inktbesparing" hint="Witte achtergrond, gekleurde rand" checked={s.inkSaving} onChange={up('inkSaving')} />
          <Toggle label="Snijlijnen tekenen" checked={s.drawBorder} onChange={up('drawBorder')} />
          <Slider label="Kaartformaat" value={s.cardSizeMm} min={40} max={65} step={1} unit=" mm" onChange={up('cardSizeMm')} />
          <Slider label="Ruimte tussen kaarten" value={s.gapMm} min={0} max={6} step={0.5} unit=" mm" onChange={up('gapMm')} />
          <p className="muted small">
            {L.cols} × {L.rows} = {L.perPage} kaarten per A4
          </p>
          <Select
            label="Dubbelzijdig omslaan langs"
            value={s.flipEdge}
            options={{ long: 'Lange zijde (standaard)', short: 'Korte zijde' }}
            onChange={up('flipEdge')}
          />
          <Select
            label="Resolutie per kaart"
            value={String(s.resolution)}
            options={{ 600: '600 px — snel, kleiner bestand', 1000: '1000 px — aanbevolen', 1600: '1600 px — maximaal' }}
            onChange={(v) => set({ ...s, resolution: Number(v) })}
          />

          <h3>Uitlijning dubbelzijdig</h3>
          <p className="muted small">
            Schuift voor- of achterkant op als je printer de twee zijden niet precies op elkaar zet. Positief = naar rechts / naar beneden,
            gezien vanaf die kant. Meet het eerst met de testpagina.
          </p>
          <button type="button" className="ghost small wide-btn" onClick={() => downloadCalibration(s)}>
            Testpagina uitlijning (PDF)
          </button>
          <Slider label="Voorkant ↔" value={s.frontOffsetX} min={-6} max={6} step={0.25} unit=" mm" onChange={up('frontOffsetX')} />
          <Slider label="Voorkant ↕" value={s.frontOffsetY} min={-6} max={6} step={0.25} unit=" mm" onChange={up('frontOffsetY')} />
          <Slider label="Achterkant ↔" value={s.backOffsetX} min={-6} max={6} step={0.25} unit=" mm" onChange={up('backOffsetX')} />
          <Slider label="Achterkant ↕" value={s.backOffsetY} min={-6} max={6} step={0.25} unit=" mm" onChange={up('backOffsetY')} />

          <h3>Lettertype</h3>
          <Select
            label="Font"
            value={customFont ? '__custom' : s.font}
            options={{ ...Object.fromEntries(FONT_CHOICES.map((f) => [f, f])), __custom: 'Eigen Google Font…' }}
            onChange={(v) => set({ ...s, font: v === '__custom' ? 'Lobster' : v })}
          />
          {customFont && (
            <Field label="Google Font-naam" hint="Exact zoals op fonts.google.com">
              <input type="text" value={s.font} onChange={(e) => up('font')(e.target.value)} />
            </Field>
          )}

          {!apiConfigured && (
            <details className="group-details">
              <summary>Spotify API-sleutel (optioneel)</summary>
              <p className="muted small">
                Alleen nodig voor playlists met meer dan ~100 nummers. Losse tracklinks werken altijd. Je kunt de sleutel ook als
                omgevingsvariabele op de server zetten.
              </p>
              <Field label="Client ID">
                <input type="password" value={creds.clientId} onChange={(e) => setCreds({ ...creds, clientId: e.target.value })} />
              </Field>
              <Field label="Client Secret">
                <input type="password" value={creds.clientSecret} onChange={(e) => setCreds({ ...creds, clientSecret: e.target.value })} />
              </Field>
            </details>
          )}
        </div>
      )}

      {tab === 'qr' && (
        <div className="group">
          <h3>Achtergrond</h3>
          <Segmented
            value={s.qrBgType}
            options={{ neon_rings: 'Neonringen', solid: 'Effen', image: 'Afbeelding' }}
            onChange={up('qrBgType')}
          />
          <ColorField label="Achtergrondkleur" value={s.qrBgColor} onChange={up('qrBgColor')} />
          {s.qrBgType === 'neon_rings' && (
            <>
              <Slider label="Ringdikte" value={s.neonThickness} min={1} max={50} onChange={up('neonThickness')} />
              <Slider label="Aantal ringen" value={s.neonCount} min={1} max={20} onChange={up('neonCount')} />
              <ColorList label="Ringkleuren" colors={s.neonColors} onChange={up('neonColors')} />
            </>
          )}
          {s.qrBgType === 'image' && (
            <>
              <ImageField label="Afbeelding voorkant" value={s.qrBgImage} onChange={up('qrBgImage')} />
              <Slider label="Schaal" value={s.qrBgScale} min={0.1} max={3} step={0.1} onChange={up('qrBgScale')} />
              <Slider label="X-verschuiving" value={s.qrBgX} min={-1} max={1} step={0.05} onChange={up('qrBgX')} />
              <Slider label="Y-verschuiving" value={s.qrBgY} min={-1} max={1} step={0.05} onChange={up('qrBgY')} />
            </>
          )}

          <h3>QR-code</h3>
          <Segmented
            value={s.qrMode}
            options={{ transparent: 'Transparant', solid: 'Met achterplaat' }}
            onChange={up('qrMode')}
          />
          <p className="muted small">
            {s.qrMode === 'solid'
              ? 'Achterplaat achter de code: meest betrouwbaar scannen, ook op drukke afbeeldingen. Zwart/wit modules passen zich aan de plaat aan.'
              : 'Klassieke look. Zwart/wit wordt automatisch omgedraaid voor contrast.'}
          </p>
          <ColorField label="Kleur modules" value={s.qrModuleColor} onChange={up('qrModuleColor')} />
          {s.qrMode === 'solid' && (
            <>
              <ColorField label="Kleur achterplaat" value={s.qrPlateColor} onChange={up('qrPlateColor')} />
              <Slider label="Marge achterplaat" value={s.qrPlatePadding} min={0} max={200} onChange={up('qrPlatePadding')} />
              <Slider label="Hoekradius" value={s.qrPlateRadius} min={0} max={100} onChange={up('qrPlateRadius')} />
            </>
          )}
          <Slider label="Grootte QR" value={s.qrSize} min={10} max={80} unit="%" onChange={up('qrSize')} />

          <TitleControls s={s} set={set} prefix="qr" positions={QR_TITLE_POSITIONS} />
        </div>
      )}

      {tab === 'sol' && (
        <div className="group">
          <h3>Kleurverloop per jaar</h3>
          <ColorList label="Van oudste naar nieuwste" colors={s.gradient} onChange={up('gradient')} />

          <h3>Achtergrond</h3>
          <Segmented value={s.solBgType} options={{ gradient: 'Jaarkleur', image: 'Afbeelding' }} onChange={up('solBgType')} />
          {s.solBgType === 'image' && (
            <>
              <ImageField label="Afbeelding achterkant" value={s.solBgImage} onChange={up('solBgImage')} />
              <Slider label="Schaal" value={s.solBgScale} min={0.1} max={3} step={0.1} onChange={up('solBgScale')} />
              <Slider label="X-verschuiving" value={s.solBgX} min={-1} max={1} step={0.05} onChange={up('solBgX')} />
              <Slider label="Y-verschuiving" value={s.solBgY} min={-1} max={1} step={0.05} onChange={up('solBgY')} />
            </>
          )}
          <Slider label="Randdikte (inktbesparing)" value={s.solBorderWidth} min={10} max={500} onChange={up('solBorderWidth')} />

          <TitleControls s={s} set={set} prefix="sol" positions={SOL_TITLE_POSITIONS} />
        </div>
      )}
    </aside>
  );
}

function downloadCalibration(s) {
  const url = URL.createObjectURL(buildCalibrationPdf(s));
  Object.assign(document.createElement('a'), { href: url, download: 'hitster-uitlijning-test.pdf' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function TitleControls({ s, set, prefix, positions }) {
  const k = (n) => `${prefix}${n}`;
  const up = (n) => (v) => set({ ...s, [k(n)]: v });
  return (
    <>
      <h3>Titel</h3>
      <Toggle label="Titel tonen" checked={s[k('TitleOn')]} onChange={up('TitleOn')} />
      {s[k('TitleOn')] && (
        <>
          <Field label="Tekst">
            <input type="text" value={s[k('Title')]} onChange={(e) => up('Title')(e.target.value)} />
          </Field>
          <Select label="Positie" value={s[k('TitlePos')]} options={positions} onChange={up('TitlePos')} />
          <Slider label="Lettergrootte" value={s[k('TitleSize')]} min={20} max={200} onChange={up('TitleSize')} />
          <ColorField label="Kleur" value={s[k('TitleColor')]} onChange={up('TitleColor')} />
          <Toggle label="Achtergrondvlak" checked={s[k('TitleBg')]} onChange={up('TitleBg')} />
        </>
      )}
    </>
  );
}
