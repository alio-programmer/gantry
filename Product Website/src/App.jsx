import { useRef } from 'react';
import { ArrowDown, ArrowUpRight, Check, ChevronDown } from 'lucide-react';
import {
  addScreen,
  detectionFacts,
  faqs,
  hero,
  navItems,
  release,
  requirements,
  sections,
  storageScreen,
} from './content.js';
import { Departures, FailureMessages, FailureStage, FoldSection, PressPlay } from './demos.jsx';
import { FlapText, Words } from './flap-components.jsx';
import { useActiveSection, useBoardPowerOn, useHeroSignal, useNavGlass, useRevealObserver } from './motion.jsx';
import { Brand, DownloadButton, Lamp } from './parts.jsx';

const SECTION_IDS = sections.map((section) => section.id);
// Requirement values that are literal text a visitor may copy: set in the mono face.
const LITERAL_TERMS = ['File', 'Storage', 'SHA-256'];

function Header({ active }) {
  const isGlass = useNavGlass();
  const activeId = SECTION_IDS[active];

  return (
    <header className={`site-header${isGlass ? ' site-header--glass' : ''}`}>
      <div className="service-line page-shell" aria-hidden="true">
        {sections.map((section, index) => (
          <span
            key={section.id}
            className="service-line__segment"
            data-state={index < active ? 'past' : index === active ? 'current' : 'next'}
          />
        ))}
      </div>
      <div className="site-header__inner page-shell">
        <Brand />
        <nav className="site-nav" aria-label="Main navigation">
          {navItems.map(([label, href]) => (
            <a href={href} key={href} aria-current={href === `#${activeId}` ? 'true' : undefined}>{label}</a>
          ))}
        </nav>
        <div className="site-header__end">
          <span className="version-label">v{release.version}</span>
          <DownloadButton compact />
        </div>
      </div>
    </header>
  );
}

function Shot({ image, caption, className = '', ...rest }) {
  return (
    <figure className={`shot ${className}`.trim()} {...rest}>
      <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function Hero() {
  const heroRef = useRef(null);
  const boardRef = useRef(null);
  const boardImageRef = useRef(null);
  const ledsRef = useRef(null);
  useHeroSignal(heroRef);
  useBoardPowerOn(boardRef, ledsRef, boardImageRef, hero.board);

  return (
    <section className="hero section--well" id="top" aria-labelledby="hero-title" ref={heroRef}>
      <div className="hero__signal-light" aria-hidden="true" />
      <div className="hero__grid page-shell">
        <div className="hero__copy">
          <FlapText
            as="h1"
            id="hero-title"
            className="hero__title"
            text="One click from idle to running."
            trigger="mount"
            delay={140}
            stagger={18}
            flips={[2, 5]}
          />
          <p className="hero__lead">
            A small always-on-top panel for Windows that starts, stops and opens your local Node dev servers.
          </p>
          <div className="hero__actions">
            <DownloadButton />
            <a className="text-link" href="#how-it-works">
              See how it works <ArrowDown aria-hidden="true" size={17} strokeWidth={1.9} />
            </a>
          </div>
          <p className="hero__release">
            Version {release.version} · portable .exe, {release.size}. Not code-signed yet, so Windows may ask you to confirm the first run.
          </p>
          <p className="hero__requirements">
            Windows 10 (1809+) or 11 <span aria-hidden="true">·</span> Needs Node.js and your package manager
          </p>
        </div>
        <figure className="hero__board" ref={boardRef}>
          <img
            ref={boardImageRef}
            className="hero__board-panel"
            src={hero.board.src}
            alt={hero.board.alt}
            width={hero.board.width}
            height={hero.board.height}
            fetchPriority="high"
            decoding="async"
          />
          <canvas className="hero__board-leds" ref={ledsRef} aria-hidden="true" />
        </figure>
      </div>
    </section>
  );
}

function SectionHead({ id, title, children }) {
  return (
    <header className="section-head">
      <Words id={id} text={title} />
      <div className="section-head__copy" data-reveal="up" style={{ '--delay': '120ms' }}>{children}</div>
    </header>
  );
}

function App() {
  const active = useActiveSection(SECTION_IDS);
  useRevealObserver();

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Header active={active} />

      <main id="main-content">
        <Hero />

        <section className="section section--canvas" id="how-it-works" aria-labelledby="replay-title" data-reveal="rule">
          <PressPlay />
        </section>

        <section className="section section--well" id="details" aria-labelledby="details-title" data-reveal="rule">
          <div className="page-shell">
            <SectionHead id="details-title" title="It finds the details. You stay in control.">
              <p>
                Pick a folder. Gantry reads <code>package.json</code> to suggest the package manager, script, port and URL.
                Change anything it gets wrong, or use your own command.
              </p>
            </SectionHead>
            <div className="split split--7-5 details-split">
              <div className="details-board">
                <Departures />
                <p className="fine-print details-board__note" data-reveal="up">
                  Gantry looks for the port in this order: a <code>--port</code> or <code>-p</code> flag in the script, a Vite,
                  Astro or Nuxt config, a <code>PORT=</code> line in <code>.env</code> (for frameworks that read it), then the
                  default above. For Express and Fastify, set the port yourself.
                </p>
              </div>
              <div className="details-side">
                <Shot
                  image={addScreen}
                  className="shot--panel"
                  caption="A Vite project detected on port 5174 from vite.config.ts. Every field stays editable."
                  data-reveal="up"
                  style={{ '--delay': '120ms' }}
                />
                <dl className="facts">
                  {detectionFacts.map(([term, value], index) => (
                    <div className="fact" key={term} data-reveal="up" style={{ '--delay': `${index * 70}ms` }}>
                      <dt>{term}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section className="section section--canvas" id="failures" aria-labelledby="failures-title" data-reveal="rule">
          <div className="page-shell split split--5-7 failures-split">
            <div className="failures-copy">
              <Words id="failures-title" text="Failures explain themselves." />
              <p className="lead" data-reveal="up" style={{ '--delay': '80ms' }}>
                A busy port, a crashed server or a server that never answers says what happened and what to do next.
                The log is one click away.
              </p>
              <FailureMessages />
              <p className="fine-print" data-reveal="up">
                Colour is never the only signal: every state has a word, a lamp and a colour.
              </p>
            </div>
            <FailureStage />
          </div>
        </section>

        <section className="section section--well" id="out-of-the-way" aria-labelledby="fold-title" data-reveal="rule">
          <FoldSection />
        </section>

        <section className="section section--canvas" id="privacy" aria-labelledby="privacy-title" data-reveal="rule">
          <div className="page-shell split split--7-5 privacy-split">
            <div className="privacy-copy">
              <Words id="privacy-title" text="Private by design." />
              <p className="statement" data-reveal="up" style={{ '--delay': '80ms' }}>
                No account. No analytics. No tracking.
              </p>
              <p data-reveal="up" style={{ '--delay': '140ms' }}>
                With default settings, your project list, settings and logs stay on your PC. The portable and Store builds
                save projects and preferences to one small local file. There is no database to install.
              </p>
              <div className="data-path" data-reveal="up" style={{ '--delay': '200ms' }}>
                <span className="label">Project data</span>
                <code>%APPDATA%\<wbr />Gantry\<wbr />gantry-data.json</code>
                <span className="data-path__note">Logs are kept in the same folder.</span>
              </div>
              <p className="fine-print" data-reveal="up">
                Deleting the portable .exe leaves that folder in place. A custom <code>GANTRY_MONGO_URI</code> can point
                project storage at a remote MongoDB server.
              </p>
              <p className="fine-print" data-reveal="up">
                This website self-hosts its fonts and adds no analytics or third-party scripts. Cloudflare serves the pages
                and the download, so it handles each request, including your IP address.
              </p>
            </div>
            <Shot
              image={storageScreen}
              className="shot--panel"
              caption="“Projects and preferences stay on this machine.”"
              data-reveal="up"
              style={{ '--delay': '120ms' }}
            />
          </div>
        </section>

        <section className="section section--well" id="download" aria-labelledby="download-title" data-reveal="rule">
          <div className="page-shell">
            <SectionHead id="download-title" title="Download for Windows">
              <p>Gantry runs your project’s own scripts. Make sure Node.js and your package manager are on PATH.</p>
            </SectionHead>

            <div className="departure" role="group" aria-label="Release status">
              <div className="departure__cell departure__cell--version">
                <span className="label">Version</span>
                <FlapText className="departure__version" text={release.version} pool="digits" stagger={60} flips={[3, 5]} threshold={0.8} />
              </div>
              <div className="departure__cell">
                <span className="label">Destination</span>
                <span className="departure__destination">Windows 10 (1809+) and 11</span>
              </div>
              <div className="departure__cell departure__cell--remarks">
                <span className="label">Remarks</span>
                <span className="departure__remarks">
                  <Lamp state="running" />
                  <FlapText text="Available now" delay={260} stagger={26} flips={[2, 4]} threshold={0.8} />
                </span>
              </div>
            </div>

            <div className="split split--7-5 download-split">
              <dl className="requirements">
                {requirements.map(([term, value], index) => (
                  <div className="requirement" key={term} data-reveal="up" style={{ '--delay': `${Math.min(index * 50, 250)}ms` }}>
                    <dt>{term}</dt>
                    <dd className={LITERAL_TERMS.includes(term) ? 'requirement__literal' : undefined}>{value}</dd>
                  </div>
                ))}
              </dl>
              <aside className="release" aria-label="Current release" data-reveal="up" style={{ '--delay': '160ms' }}>
                <span className="release__status"><Check aria-hidden="true" size={17} strokeWidth={2} /> Released {release.date}</span>
                <h3>One file. No installer.</h3>
                <p>
                  Download {release.file} ({release.size}) and run it. There is nothing to install and no auto-update yet:
                  new versions will appear on this page.
                </p>
                <DownloadButton className="release__button" />
                <p className="fine-print">
                  Not code-signed yet. If Windows SmartScreen says it protected your PC, choose More info, then Run anyway.
                  To check the file, run <code>Get-FileHash .\{release.file}</code> in PowerShell and compare the result with
                  the SHA-256 listed here.
                </p>
              </aside>
            </div>
          </div>
        </section>

        <section className="section section--canvas" id="faq" aria-labelledby="faq-title" data-reveal="rule">
          <div className="page-shell faq-split">
            <div className="faq-head">
              <Words id="faq-title" text="Questions, answered." />
              <p data-reveal="up" style={{ '--delay': '100ms' }}>Requirements, project support, storage and Windows behaviour.</p>
            </div>
            <div className="faq-list">
              {faqs.map((item, index) => (
                <details key={item.question} data-reveal="up" style={{ '--delay': `${Math.min(index * 40, 200)}ms` }}>
                  <summary>
                    <span>{item.question}</span>
                    <ChevronDown aria-hidden="true" size={20} strokeWidth={1.8} />
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer section--well">
        <div className="page-shell site-footer__main">
          <div className="site-footer__brand">
            <Brand footer />
            <FlapText as="p" className="site-footer__tagline" text="A departure board for localhost." stagger={16} flips={[2, 4]} threshold={0.9} />
          </div>
          <nav aria-label="Footer navigation">
            {navItems.map(([label, href]) => (
              <a href={href} key={href}>{label}</a>
            ))}
            <a href="#top">Back to top <ArrowUpRight aria-hidden="true" size={16} strokeWidth={1.8} /></a>
          </nav>
        </div>
        <div className="page-shell site-footer__meta">
          <span><a href="/LICENSE.txt">MIT licence</a> · © 2026 Gaurav</span>
          <span className="numeric">Gantry {release.version} · Windows</span>
          <span><a href="/FONT-LICENSES.txt">Font licences</a> · No analytics · Self-hosted fonts</span>
        </div>
      </footer>
    </>
  );
}

export default App;
