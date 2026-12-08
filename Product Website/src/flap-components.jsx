import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fontReady, motionAllowed, runFlap } from './flap.js';

/**
 * Text that flips into place like a departure board.
 * trigger "mount" flips on load, "view" when it scrolls into view, "external" when `run` is true.
 */
export function FlapText({
  as: Tag = 'span',
  text,
  className = '',
  trigger = 'view',
  run = false,
  threshold = 0.5,
  mode,
  pool,
  delay = 0,
  stagger,
  flips,
  flipMs,
  lastFlipMs,
  alternates,
  onDone,
  ...rest
}) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(trigger === 'mount');
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (trigger !== 'view') return undefined;
    const node = ref.current;
    if (!node) return undefined;
    if (!('IntersectionObserver' in window)) {
      setSeen(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    }, { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [trigger, threshold]);

  const go = trigger === 'external' ? run : seen;

  useEffect(() => {
    const node = ref.current;
    if (!node || !go || node.dataset.flap === 'done') return undefined;
    if (!motionAllowed()) {
      node.dataset.flap = 'done';
      doneRef.current?.();
      return undefined;
    }
    let cancelled = false;
    let handle = null;
    fontReady(node).then((ready) => {
      if (cancelled) return;
      if (!ready) {
        node.dataset.flap = 'done';
        doneRef.current?.();
        return;
      }
      handle = runFlap(node, {
        mode, pool, delay, stagger, flips, flipMs, lastFlipMs, alternates,
        onDone: () => doneRef.current?.(),
      });
    });
    return () => {
      cancelled = true;
      handle?.cancel();
    };
    // The flip runs once per element; the options are read when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);

  return (
    <Tag ref={ref} className={`flap-text ${className}`.trim()} data-flap="pending" {...rest}>
      {text}
    </Tag>
  );
}

/**
 * An image that changes like a split-flap module: the old picture's top half falls away and the
 * new picture's bottom half lands. The base <img> always carries the current src and alt text;
 * the flap overlay is aria-hidden and exists only during the flip.
 */
export function FlapImage({ src, alt, width, height, className = '', duration = 440, children, eager = false }) {
  const [shown, setShown] = useState(src);
  const [previous, setPrevious] = useState(null);
  const shownRef = useRef(src);
  const leafTop = useRef(null);
  const leafBottom = useRef(null);

  useEffect(() => {
    if (src === shownRef.current) return undefined;
    const from = shownRef.current;
    shownRef.current = src;
    if (!motionAllowed()) {
      setPrevious(null);
      setShown(src);
      return undefined;
    }
    let cancelled = false;
    const img = new Image();
    img.src = src;
    const ready = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
    ready.then(() => {
      if (cancelled) return;
      setPrevious(from);
      setShown(src);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  useLayoutEffect(() => {
    if (!previous) return undefined;
    const top = leafTop.current;
    const bottom = leafBottom.current;
    if (!top || !bottom || !top.animate) {
      setPrevious(null);
      return undefined;
    }
    const half = duration / 2;
    let landing = null;
    const falling = top.animate(
      [
        { transform: 'rotateX(0deg)', filter: 'brightness(1)' },
        { transform: 'rotateX(-90deg)', filter: 'brightness(0.55)' },
      ],
      { duration: half, easing: 'cubic-bezier(0.5, 0, 0.85, 0.35)', fill: 'forwards' },
    );
    falling.onfinish = () => {
      top.style.visibility = 'hidden';
      bottom.style.visibility = 'visible';
      landing = bottom.animate(
        [
          { transform: 'rotateX(90deg)', filter: 'brightness(0.7)' },
          { transform: 'rotateX(0deg)', filter: 'brightness(1)' },
        ],
        { duration: half, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)', fill: 'forwards' },
      );
      landing.onfinish = () => setPrevious(null);
    };
    return () => {
      falling.cancel();
      landing?.cancel();
    };
  }, [previous, duration]);

  return (
    <div className={`flap-image ${className}`.trim()} style={{ aspectRatio: `${width} / ${height}` }}>
      <img
        className="flap-image__base"
        src={shown}
        alt={alt}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
      {previous ? (
        // Keyed per flip so every flip starts from fresh layers.
        <div className="flap-image__overlay" aria-hidden="true" key={`${previous}>${shown}`}>
          <div className="flap-image__half flap-image__half--bottom"><img src={previous} alt="" /></div>
          <div className="flap-image__leaf flap-image__leaf--top" ref={leafTop}><img src={previous} alt="" /></div>
          <div className="flap-image__leaf flap-image__leaf--bottom" ref={leafBottom} style={{ visibility: 'hidden' }}>
            <img src={shown} alt="" />
          </div>
        </div>
      ) : null}
      {children}
    </div>
  );
}

/** A heading whose words rise out of a mask when it scrolls into view. */
export function Words({ as: Tag = 'h2', text, className = '', ...rest }) {
  const words = text.split(' ');
  return (
    <Tag className={`words ${className}`.trim()} data-reveal="words" {...rest}>
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          <span className="words__mask"><span className="words__word" style={{ '--i': index }}>{word}</span></span>
          {index < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </Tag>
  );
}

/** A transparent button laid exactly over a button inside a screenshot. */
export function Hotspot({ rect, label, onClick, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`hotspot ${className}`.trim()}
      style={{ left: `${rect.left}%`, top: `${rect.top}%`, width: `${rect.width}%`, height: `${rect.height}%` }}
      aria-label={label}
      title={label}
      onClick={onClick}
      {...rest}
    />
  );
}
