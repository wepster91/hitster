import { useRef } from 'react';

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      {children}
    </label>
  );
}

export function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, unit = '' }) {
  return (
    <Field label={label}>
      <div className="slider">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <output>
          {value}
          {unit}
        </output>
      </div>
    </Field>
  );
}

export function Select({ label, value, options, onChange }) {
  const entries = Array.isArray(options) ? options.map((o) => [o, o]) : Object.entries(options);
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {entries.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function ColorField({ label, value, onChange }) {
  return (
    <label className="color-field">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <span>{label}</span>
      <code>{value}</code>
    </label>
  );
}

export function Segmented({ value, options, onChange }) {
  return (
    <div className="segmented" role="radiogroup">
      {Object.entries(options).map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function ColorList({ label, colors, onChange, hint }) {
  const set = (i, c) => onChange(colors.map((x, j) => (j === i ? c : x)));
  const move = (i, d) => {
    const next = [...colors];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="color-list">
      <div className="field-label">
        {label}
        {hint && <small>{hint}</small>}
      </div>
      <div className="swatch-strip" style={{ background: `linear-gradient(90deg, ${colors.join(',')})` }} />
      {colors.map((c, i) => (
        <div className="color-row" key={i}>
          <input type="color" value={c} onChange={(e) => set(i, e.target.value.toUpperCase())} />
          <code>{c}</code>
          <button type="button" className="icon" title="Omhoog" disabled={i === 0} onClick={() => move(i, -1)}>
            ↑
          </button>
          <button type="button" className="icon" title="Omlaag" disabled={i === colors.length - 1} onClick={() => move(i, 1)}>
            ↓
          </button>
          <button type="button" className="icon" title="Verwijderen" disabled={colors.length <= 1} onClick={() => onChange(colors.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="ghost small" onClick={() => onChange([...colors, '#FFFFFF'])}>
        + Kleur toevoegen
      </button>
    </div>
  );
}

export function ImageField({ label, value, onChange }) {
  const ref = useRef();
  const pick = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result);
    reader.readAsDataURL(file);
  };
  return (
    <div className="image-field">
      <div className="field-label">{label}</div>
      {value ? (
        <div className="image-preview">
          <img src={value} alt="" />
          <button type="button" className="ghost small" onClick={() => onChange(null)}>
            Verwijderen
          </button>
        </div>
      ) : (
        <button type="button" className="ghost" onClick={() => ref.current.click()}>
          Afbeelding kiezen…
        </button>
      )}
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files[0])} />
      <small className="muted">Vierkant werkt het best (bijv. 2000×2000 px). Niet opgeslagen na herladen.</small>
    </div>
  );
}
