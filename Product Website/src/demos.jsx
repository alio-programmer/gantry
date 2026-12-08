import { useEffect, useRef, useState } from 'react';
import {
  failure,
  failureMessages,
  fold,
  frameworks,
  replay,
  replaySteps,
  trayLamps,
} from './content.js';
import { FlapImage, FlapText, Hotspot, Words } from './flap-components.jsx';
import { motionAllowed } from './flap.js';
import { useInViewOnce, usePreload } from './motion.jsx';
import { Keys, Lamp, Mark } from './parts.jsx';

const rectStyle = (rect) => ({
  left: `${rect.left}%`,
  top: `${rect.top}%`,
  width: `${rect.width}%`,
  height: `${rect.height}%`,
});

/* ─────────────────────────────── Press play ─────────────────────────────── */

const STATE_WORD = { stopped: 'Stopped', starting: 'Starting', running: 'Running' };
const PROBE_LABELS = ['0.5 s', '1.0 s', '1.5 s', '2.0 s'];
const REPLAY_SOURCES = [
  replay.rows.stopped.src,
  replay.rows.starting.src,
  replay.rows.running.src,
  replay.notice.src,
];
// The play button's centre, as a share of the row's width: the cue's leader drops onto it.
const CUE_X = replay.rows.stopped.button.left + (replay.rows.stopped.button.width / 2);

/**
 * One click from idle to running, with the real interface: the visitor presses the row's own
 * play button and the screenshots replay the app's state changes in order.
 */
export function PressPlay() {
  const [state, setState] = useState('stopped');
  const [probes, setProbes] = useState(0);
  const [notice, setNotice] = useState(false);
  const [played, setPlayed] = useState(false);
  const [message, setMessage] = useState('Dashboard is stopped. Press its play button.');
  const timers = useRef([]);
  const stageRef = useRef(null);
  const near = useInViewOnce(stageRef, 0, '0px 0px 700px 0px');
  const inView = useInViewOnce(stageRef, 0.55);
  usePreload(REPLAY_SOURCES, near);

  const clearTimers = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);
  const later = (ms, task) => timers.current.push(window.setTimeout(task, ms));

  const start = () => {
    clearTimers();
    setPlayed(true);
    setState('starting');
    setProbes(0);
    setNotice(false);
    setMessage('Starting. Gantry runs pnpm run dev and checks port 5173 every 500 ms.');
    [500, 1000, 1500].forEach((ms, index) => later(ms, () => setProbes(index + 1)));
    later(2000, () => {
      setProbes(4);
      setState('running');
      setMessage('Running. Port 5173 answered after 2.0 seconds and is now the link.');
    });
    later(2200, () => setNotice(true));
  };

  const stop = () => {
    clearTimers();
    setState('stopped');
    setProbes(0);
    setNotice(false);
    setMessage('Stopped. Gantry ends the whole process tree.');
  };

  const row = replay.rows[state];
  const phase = state === 'stopped' ? 0 : state === 'running' ? 3 : probes > 0 ? 2 : 1;
  const segmentState = (index) => {
    if (state === 'running') return 'answered';
    if (state !== 'starting') return 'empty';
    if (probes > index) return 'probed';
    return probes === index ? 'filling' : 'empty';
  };

  return (
    <div className="page-shell split split--5-7 replay-split">
      <div className="replay-copy">
        <Words id="replay-title" text="Press play." />
        <p className="lead" data-reveal="up" style={{ '--delay': '80ms' }}>
          One click starts the server. Gantry watches the port and tells you the moment it answers.
        </p>
        <ol className="replay-steps" aria-label="What happens after one click">
          {replaySteps.map((step, index) => {
            const number = index + 1;
            const status = phase === 0 ? 'idle' : number < phase ? 'done' : number === phase ? 'active' : 'idle';
            return (
              <li
                key={step.number}
                className="replay-step"
                data-status={status}
                data-reveal="up"
                style={{ '--delay': `${140 + (index * 70)}ms` }}
              >
                <span className="replay-step__number">{step.number}</span>
                <span className="replay-step__body">
                  <strong>{step.title}</strong>
                  <span>{step.copy}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="replay" data-state={state} ref={stageRef} data-reveal="up" style={{ '--delay': '120ms' }}>
        <div className="replay__bar">
          <span className="label">Replay · Dashboard</span>
          <span className={`replay__status replay__status--${state}`}>
            <Lamp state={state} />
            {STATE_WORD[state]}
          </span>
        </div>

        <div className="probe" aria-hidden="true">
          <span className="probe__port">Port 5173</span>
          <span className="probe__track">
            {PROBE_LABELS.map((label, index) => (
              <span key={label} className="probe__segment" data-state={segmentState(index)}>
                <span className="probe__fill" />
                <span className="probe__time">{label}</span>
              </span>
            ))}
          </span>
          <span className="probe__rate">Checked every 500 ms</span>
        </div>

        <div className="replay__row">
          {!played ? (
            <span className={`replay__cue${inView ? ' is-on' : ''}`} style={{ left: `${CUE_X}%` }} aria-hidden="true">
              <span className="replay__cue-label">Press play</span>
            </span>
          ) : null}
          <FlapImage
            src={row.src}
            alt={row.alt}
            width={replay.width}
            height={replay.height}
            className="replay__image"
          >
            <Hotspot
              rect={row.button}
              label={state === 'stopped' ? 'Start Dashboard' : 'Stop Dashboard'}
              onClick={state === 'stopped' ? start : stop}
              className={`hotspot--button${!played ? ' hotspot--cue' : ''}`}
              aria-describedby="replay-caption"
            />
            {state === 'running' ? (
              <Hotspot
                rect={replay.rows.running.port}
                label="Open Dashboard at http://localhost:5173"
                onClick={() => setMessage('In Gantry, this opens http://localhost:5173 in your browser.')}
              />
            ) : null}
          </FlapImage>
        </div>

        {/* Where the app shows its notice: under the rows. Before the first press, the cue's leader ends here. */}
        <div className="replay__notice" data-on={notice ? 'true' : 'false'}>
          <img
            src={replay.notice.src}
            alt={notice ? replay.notice.alt : ''}
            aria-hidden={notice ? undefined : 'true'}
            width={replay.notice.width}
            height={replay.notice.height}
            loading="lazy"
            decoding="async"
          />
        </div>

        <p className="replay__message" aria-live="polite">{message}</p>

        <p className="replay__caption" id="replay-caption">
          Four real screenshots of one project, replayed in order. In Gantry, your project’s own start-up time sets the pace.
        </p>
      </div>
    </div>
  );
}

/* ─────────────────────────────── Departures ─────────────────────────────── */

const alternatesFor = (index) => [
  frameworks[(index + 4) % frameworks.length].name,
  frameworks[(index + 9) % frameworks.length].name,
];

/** Recognised frameworks as a departure board: the platform is the port Gantry suggests. */
export function Departures() {
  const ref = useRef(null);
  const started = useInViewOnce(ref, 0.22);

  return (
    <div className="departures" ref={ref}>
      <table>
        <caption className="sr-only">
          Recognised frameworks, the package Gantry looks for, and the port it suggests by default.
        </caption>
        <thead>
          <tr>
            <th scope="col">Port</th>
            <th scope="col">Framework</th>
            <th scope="col">Package</th>
          </tr>
        </thead>
        <tbody>
          {frameworks.map((framework, index) => (
            <tr key={framework.name}>
              <td className="departures__port">
                {framework.port ? (
                  <FlapText
                    text={framework.port}
                    trigger="external"
                    run={started}
                    pool="digits"
                    delay={index * 70}
                    stagger={30}
                    flips={[3, 6]}
                    flipMs={56}
                    lastFlipMs={104}
                  />
                ) : (
                  <>
                    <FlapText text="—" trigger="external" run={started} delay={index * 70} aria-hidden="true" />
                    <span className="sr-only">No default port</span>
                  </>
                )}
              </td>
              <th scope="row" className="departures__name">
                <FlapText
                  className="departures__name-text"
                  text={framework.name}
                  trigger="external"
                  run={started}
                  mode="word"
                  alternates={alternatesFor(index)}
                  delay={(index * 70) + 70}
                />
              </th>
              <td className="departures__from"><code>{framework.from}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─────────────────────────────── Failures ─────────────────────────────── */

export function FailureMessages() {
  return (
    <ul className="failure-list">
      {failureMessages.map((item, index) => (
        <li key={item.label} className="failure-item" data-reveal="up" style={{ '--delay': `${index * 70}ms` }}>
          <span className="failure-item__label"><Lamp state="fault" />{item.label}</span>
          <span className="failure-item__message">“{item.message}”</span>
          <span className="failure-item__note">{item.note}</span>
        </li>
      ))}
    </ul>
  );
}

/** The failed row, and its log streaming in. "View logs" on the row replays the stream. */
export function FailureStage() {
  const logRef = useRef(null);
  const seen = useInViewOnce(logRef, 0.3);
  const [replays, setReplays] = useState(0);

  const showLogs = () => {
    setReplays((count) => count + 1);
    logRef.current?.scrollIntoView({ block: 'nearest', behavior: motionAllowed() ? 'smooth' : 'auto' });
  };

  return (
    <div className="failure-stage">
      <div className="failure-stage__row" data-reveal="up">
        <div className="shot shot--row" style={{ aspectRatio: `${failure.row.width} / ${failure.row.height}` }}>
          <img
            src={failure.row.src}
            alt={failure.row.alt}
            width={failure.row.width}
            height={failure.row.height}
            loading="lazy"
            decoding="async"
          />
          <Hotspot rect={failure.row.logs} label="View logs for Orders API" onClick={showLogs} />
        </div>
        <span
          className="failure-stage__leader"
          style={{ left: `${failure.row.logs.left + (failure.row.logs.width / 2)}%` }}
          aria-hidden="true"
        />
      </div>
      <figure className="failure-stage__logs" ref={logRef}>
        <div
          className="log-frame"
          data-stream={seen ? 'play' : 'wait'}
          key={replays}
          style={{ aspectRatio: `${failure.logs.width} / ${failure.logs.height}` }}
        >
          <img
            src={failure.logs.src}
            alt={failure.logs.alt}
            width={failure.logs.width}
            height={failure.logs.height}
            loading="lazy"
            decoding="async"
          />
          <span className="log-frame__mask" style={rectStyle(failure.logs.output)} aria-hidden="true" />
        </div>
        <figcaption>The log keeps the process output, without colour codes, so the last run is still readable.</figcaption>
      </figure>
    </div>
  );
}

/* ─────────────────────────────── Fold ─────────────────────────────── */

// The pill sits over the top of the board image; both are 372 CSS px wide in the app.
const PILL_SHARE = (fold.pill.height / fold.board.height) * 100;
const EXPAND_RECT = {
  left: fold.pill.expand.left,
  width: fold.pill.expand.width,
  top: (fold.pill.expand.top * PILL_SHARE) / 100,
  height: (fold.pill.expand.height * PILL_SHARE) / 100,
};

export function FoldSection() {
  const frameRef = useRef(null);
  const inView = useInViewOnce(frameRef, 0.6);
  const [collapsed, setCollapsed] = useState(false);
  const [pressed, setPressed] = useState(false);
  const touched = useRef(false);

  const setFold = (next) => {
    setCollapsed(next);
    if (next) {
      setPressed(true);
      window.setTimeout(() => setPressed(false), 280);
    }
  };

  // On wide screens the board folds by itself once, beside the copy that explains it. On a
  // phone the empty footprint would fill the screen, so it waits for a tap on the chevron.
  useEffect(() => {
    if (!inView || touched.current || !window.matchMedia('(min-width: 901px)').matches) return undefined;
    const timer = window.setTimeout(() => {
      if (!touched.current) setFold(true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [inView]);

  const toggle = (next) => {
    touched.current = true;
    setFold(next);
  };

  // Like the app: Esc folds the board while the demo has keyboard focus.
  const onKeyDown = (event) => {
    if (event.key === 'Escape' && !collapsed) {
      event.preventDefault();
      toggle(true);
      window.requestAnimationFrame(() => frameRef.current?.querySelector('.hotspot')?.focus());
    }
  };

  return (
    <div className="page-shell split split--5-7 fold-split">
      <div className="fold" data-state={collapsed ? 'pill' : 'board'} data-reveal="up" onKeyDown={onKeyDown}>
        <p className="fold__caption" aria-live="polite">
          {collapsed
            ? 'Collapsed. The service line still shows every project. Press the pill to open it again.'
            : 'The whole board. Press its chevron to fold it away.'}
        </p>
        <div className="fold__frame" ref={frameRef} style={{ aspectRatio: `${fold.board.width} / ${fold.board.height}` }}>
          {/* The board's footprint stays as a hairline once it folds: the space it gives back. */}
          <span className="fold__footprint" aria-hidden="true" />
          <img
            className="fold__board"
            src={fold.board.src}
            alt={collapsed ? '' : fold.board.alt}
            aria-hidden={collapsed ? 'true' : undefined}
            width={fold.board.width}
            height={fold.board.height}
            loading="lazy"
            decoding="async"
          />
          <img
            className="fold__pill"
            src={fold.pill.src}
            alt={collapsed ? fold.pill.alt : ''}
            aria-hidden={collapsed ? undefined : 'true'}
            width={fold.pill.width}
            height={fold.pill.height}
            loading="lazy"
            decoding="async"
          />
          {collapsed ? (
            <Hotspot rect={EXPAND_RECT} label="Expand the panel" onClick={() => toggle(false)} />
          ) : (
            <Hotspot rect={fold.board.collapse} label="Collapse the panel to a pill" onClick={() => toggle(true)} />
          )}
        </div>
      </div>

      <div className="fold-copy">
        <Words id="fold-title" text="Stays out of the way." />
        <p className="lead" data-reveal="up" style={{ '--delay': '80ms' }}>
          Keep the panel open, or fold it into a slim pill that still shows every project’s state.
        </p>
        <dl className="controls">
          <div className="control" data-reveal="up" style={{ '--delay': '120ms' }}>
            <dt><Keys keys={['Esc']} pressed={pressed} /></dt>
            <dd><strong>Collapse to the pill.</strong> The chevron does the same.</dd>
          </div>
          <div className="control" data-reveal="up" style={{ '--delay': '180ms' }}>
            <dt><Keys keys={['Ctrl', 'Alt', 'Space']} /></dt>
            <dd><strong>Show or hide it from anywhere.</strong> You can change the shortcut or turn it off.</dd>
          </div>
          <div className="control control--lamps" data-reveal="up" style={{ '--delay': '240ms' }}>
            <dt>
              <span className="tray-lamps">
                {trayLamps.map((lamp) => (
                  <span key={lamp.tone} className="tray-lamp">
                    <Mark size={28} tone={lamp.tone} />
                    <span className="tray-lamp__word">{lamp.state}</span>
                  </span>
                ))}
              </span>
            </dt>
            <dd>
              <strong>The tray lamp shows the whole board.</strong> Rust if anything failed, otherwise
              sage if a server is running, amber if one is starting, and unlit when all are idle.
            </dd>
          </div>
          <div className="control" data-reveal="up" style={{ '--delay': '300ms' }}>
            <dt><span className="control__word">Notify</span></dt>
            <dd><strong>Optional Windows notifications</strong> when a server is ready or stops unexpectedly, while the panel is hidden or not focused.</dd>
          </div>
          <div className="control" data-reveal="up" style={{ '--delay': '360ms' }}>
            <dt><span className="control__word">On top</span></dt>
            <dd><strong>Floats above other windows</strong> and remembers where you put it.</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
