import { Download } from 'lucide-react';
import { downloadHref, release } from './content.js';

/**
 * The Gantry mark, inline so its lamp can light up. Geometry copied unchanged from
 * knowledge base/assets/gantry-mark.svg (and gantry-mark-small.svg below 28px).
 */
export function Mark({ size = 36, tone = 'accent', className = '' }) {
  const slotted = size >= 28;
  return (
    <svg
      className={`mark mark--${tone} ${className}`.trim()}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <g className="mark__frame">
        <rect x="14" y="12" width="72" height="16" />
        <rect x="14" y="72" width="72" height="16" />
        <rect x="71" y="63" width="15" height="10" />
        {slotted ? (
          <>
            <rect x="14" y="27" width="15" height="21.8" />
            <rect x="14" y="51.2" width="15" height="21.8" />
          </>
        ) : (
          <rect x="14" y="27" width="15" height="46" />
        )}
      </g>
      <rect className="mark__lamp" x="46" y="50" width="40" height="14" />
    </svg>
  );
}

export function Brand({ footer = false }) {
  return (
    <a className={`brand${footer ? ' brand--footer' : ''}`} href="#top" aria-label="Gantry, back to top">
      <Mark size={footer ? 44 : 36} />
      <span className="brand__word">GANTRY</span>
    </a>
  );
}

export function DownloadButton({ compact = false, className = '' }) {
  return (
    <a
      className={`download-button${compact ? ' download-button--compact' : ''} ${className}`.trim()}
      href={downloadHref}
      download={release.file}
      aria-label={`Download for Windows: Gantry ${release.version}, portable .exe, ${release.size}`}
    >
      <Download aria-hidden="true" size={compact ? 15 : 18} strokeWidth={1.9} />
      <span>{compact ? 'Download' : 'Download for Windows'}</span>
    </a>
  );
}

/** A state lamp: always paired with a word, never colour alone. */
export function Lamp({ state }) {
  return <span className={`lamp lamp--${state}`} aria-hidden="true" />;
}

export function Keys({ keys, pressed = false }) {
  return (
    <span className={`keys${pressed ? ' is-pressed' : ''}`}>
      {keys.map((key, index) => (
        <span key={key} className="keys__item">
          {index > 0 ? <span className="keys__plus" aria-hidden="true">+</span> : null}
          <kbd>{key}</kbd>
        </span>
      ))}
    </span>
  );
}
