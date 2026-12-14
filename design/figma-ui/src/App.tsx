import { useState, type ReactNode } from "react";
import concertSheet from "./assets/concert-contact-sheet.png";
import {
  AddShowScreen,
  ArtistScreen,
  DiaryScreen,
  EntryScreen,
  HomeScreen,
  ListsScreen,
  ManualScreen,
  ProfileScreen,
  SearchScreen,
  SettingsScreen,
  ShowScreen,
  StatesScreen,
  StatsScreen,
  VenueScreen,
  WantScreen,
} from "./ProductScreens";

type IconName =
  | "search"
  | "home"
  | "book"
  | "list"
  | "user"
  | "plus"
  | "heart"
  | "star"
  | "chevron"
  | "x"
  | "check"
  | "upload"
  | "music";

const iconPaths: Record<IconName, ReactNode> = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
  book: <><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H11v18H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M20 4.5A2.5 2.5 0 0 0 17.5 2H13v18h4.5A2.5 2.5 0 0 1 20 22z" /></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.7-4 3.4-6 8-6s7.3 2 8 6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
  star: <path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12 4 4L19 6" />,
  upload: <><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M4 15v5h16v-5" /></>,
  music: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
};

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {iconPaths[name]}
    </svg>
  );
}

function Button({ children, variant = "secondary", icon, onClick, type = "button" }: { children: ReactNode; variant?: "primary" | "secondary" | "text" | "icon"; icon?: IconName; onClick?: () => void; type?: "button" | "submit" }) {
  return <button type={type} className={`button ${variant}`} onClick={onClick}>{icon && <Icon name={icon} size={17} />}{children}</button>;
}

const tones = ["rose", "slate", "olive", "terra", "plum", "teal", "ochre", "blue", "brick", "moss", "violet", "clay"];
const shows = [
  ["Björk", "12 OCT 2024", "LONDON"],
  ["Jamie xx", "28 SEP 2024", "PARIS"],
  ["Fontaines D.C.", "03 SEP 2024", "DUBLIN"],
  ["Charli xcx", "22 AUG 2024", "LONDON"],
  ["Overmono", "18 AUG 2024", "BRISTOL"],
  ["The Smile", "09 JUL 2024", "AMSTERDAM"],
  ["LCD Soundsystem", "29 JUN 2024", "GLASTONBURY"],
  ["Fred again..", "15 JUN 2024", "BERLIN"],
  ["Mitski", "08 MAY 2024", "MANCHESTER"],
  ["Four Tet", "26 APR 2024", "LONDON"],
  ["The National", "14 MAR 2024", "BRIGHTON"],
  ["Caroline Polachek", "17 FEB 2024", "LONDON"],
  ["Aphex Twin", "18 NOV 2023", "BRISTOL"],
  ["boygenius", "04 NOV 2023", "LONDON"],
  ["Arctic Monkeys", "22 SEP 2023", "SHEFFIELD"],
  ["Lorde", "11 AUG 2023", "OSLO"],
  ["Burial", "29 JUL 2023", "LONDON"],
  ["Rosalía", "05 JUL 2023", "BARCELONA"],
];

function Cover({ index = 0, size = "medium", photo = false }: { index?: number; size?: "tiny" | "small" | "medium" | "large"; photo?: boolean }) {
  const show = shows[index % shows.length];
  const photoIndex = index % 6;
  return (
    <div className={`cover cover-${size} ${photo ? "photo" : `tone-${tones[index % tones.length]}`}`}>
      {photo && <div className={`photo-crop photo-${photoIndex}`} />}
      <div className="cover-content">
        <strong>{show[0]}</strong>
        <span>{show[1]}<br />{show[2]}</span>
      </div>
    </div>
  );
}

function Rating({ value = 4.5, input = false }: { value?: number; input?: boolean }) {
  return (
    <div className={`rating ${input ? "rating-input" : ""}`} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => <Icon key={star} name="star" size={17} />)}
      <span>{value.toFixed(1)}</span>
    </div>
  );
}

function Field({ label, placeholder, mono = false, success }: { label?: string; placeholder: string; mono?: boolean; success?: boolean }) {
  return (
    <label className="field">
      {label && <span>{label}</span>}
      <span className={`input-wrap ${mono ? "mono" : ""}`}>
        <input placeholder={placeholder} />
        {success && <i className="success"><Icon name="check" size={13} /></i>}
      </span>
    </label>
  );
}

function Logo() {
  return <div className="logo">afterset<span>.</span></div>;
}

function Avatar({ large = false }: { large?: boolean }) {
  return <div className={`avatar ${large ? "avatar-large" : ""}`}>N</div>;
}

function ProductNav() {
  return (
    <>
      <header className="product-nav">
        <div className="nav-inner">
          <Logo />
          <nav className="desktop-links">
            <button className="active">Home</button><button>Diary</button><button>Lists</button><button>Stats</button>
          </nav>
          <div className="nav-actions">
            <label className="nav-search"><Icon name="search" size={17} /><input placeholder="Search shows, artists..." /></label>
            <Button variant="primary" icon="plus">Add a show</Button>
            <button className="mobile-search"><Icon name="search" /></button>
            <Avatar />
          </div>
        </div>
      </header>
      <nav className="mobile-nav">
        <button className="active"><Icon name="home" /><span>Home</span></button>
        <button><Icon name="book" /><span>Diary</span></button>
        <button className="mobile-add"><Icon name="plus" size={24} /></button>
        <button><Icon name="list" /><span>Lists</span></button>
        <button><Icon name="user" /><span>Profile</span></button>
      </nav>
    </>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <section className="ds-section"><div className="section-label"><h2>{title}</h2>{note && <p>{note}</p>}</div><div>{children}</div></section>;
}

function DiaryRow({ index, second = false }: { index: number; second?: boolean }) {
  const show = shows[index];
  return (
    <div className="diary-row">
      <Cover index={index} size="tiny" photo={second} />
      <div className="diary-main"><strong>{show[0]}</strong><span>{second ? "Alexandra Palace" : "Roundhouse"} · {show[2]}</span><Rating value={second ? 4 : 4.5} /></div>
      <time>{show[1]}</time>
      <Icon name="chevron" size={17} />
    </div>
  );
}

function ComponentsPage() {
  const [toast, setToast] = useState(false);
  return (
    <div>
      <ProductNav />
      <main className="components-page page-width">
        <div className="page-heading">
          <div><span className="eyebrow">AFTERSET / SYSTEM 01</span><h1>The live archive.</h1><p>A calm, compact system for the loudest nights.</p></div>
          <div className="theme-chip"><span />DARK / DEFAULT</div>
        </div>

        <Section title="Foundation" note="Neutral interface. The archive supplies the colour.">
          <div className="foundation-grid">
            <div className="swatches">
              {["Page", "Surface", "Hover", "Divider", "Primary", "Secondary", "Hint", "Accent"].map((label, i) => <div key={label}><i className={`swatch swatch-${i}`} /><span>{label}</span></div>)}
            </div>
            <div className="type-sample"><span>Geist / 40 / 600</span><strong>Years of nights,<br />kept together.</strong><p>Body 15 — Clear, quiet and made to be read for years.</p><code>12 OCT 2024 · LONDON · 048 SHOWS</code></div>
          </div>
        </Section>

        <Section title="Covers" note="2:3 portrait tiles · generated colour or photography">
          <div className="cover-showcase">
            <div><Cover index={0} size="tiny" /><small>48</small></div>
            <div><Cover index={1} size="small" /><small>72</small></div>
            <div><Cover index={2} size="medium" /><small>120</small></div>
            <div><Cover index={4} size="large" /><small>200</small></div>
            <div><Cover index={5} size="large" photo /><small>PHOTO</small></div>
          </div>
        </Section>

        <Section title="Actions & inputs" note="Focused, direct and low-noise.">
          <div className="controls-grid">
            <div className="control-stack">
              <div className="button-row"><Button variant="primary" onClick={() => setToast(true)}>Save show</Button><Button>Cancel</Button><Button variant="text">Remove</Button><Button variant="icon"><Icon name="heart" /></Button></div>
              <Field label="SHOW TITLE" placeholder="Artist or event" />
              <label className="field"><span>SEARCH</span><span className="input-wrap search-field"><Icon name="search" size={17} /><input defaultValue="Four Tet" /><kbd>⌘ K</kbd></span></label>
              <div className="search-results">
                <span>ARTISTS</span><div><Cover index={9} size="tiny" /><p><strong>Four Tet</strong><small>12 shows in your diary</small></p><kbd>↵</kbd></div>
                <div><Cover index={7} size="tiny" /><p><strong>Fred again..</strong><small>4 shows in your diary</small></p></div>
              </div>
            </div>
            <div className="control-stack">
              <label className="field"><span>TAGS</span><span className="tag-input"><i>festival <Icon name="x" size={12} /></i><i>friends <Icon name="x" size={12} /></i><input placeholder="Add tag..." /></span></label>
              <div><span className="micro-label">FILTERS</span><div className="chips"><button className="active">All shows <b>48</b></button><button>Concerts <b>31</b></button><button>Festivals <b>9</b></button><button>DJ sets <b>8</b></button></div></div>
              <div><span className="micro-label">RATING / DISPLAY</span><Rating value={4.5} /></div>
              <div><span className="micro-label">RATING / INPUT</span><Rating value={3.5} input /></div>
              <div className="tabs"><button className="active">Upcoming</button><button>Past shows</button><button>Drafts <b>2</b></button></div>
            </div>
          </div>
        </Section>

        <Section title="Archive rows" note="Dense enough for decades of entries.">
          <div className="rows-demo">
            <DiaryRow index={1} /><DiaryRow index={6} second />
            <div className="set-row"><span className="set-number">01</span><div><strong>Archangel</strong><span>Burial</span></div><time>05:42</time><button><Icon name="heart" size={17} /></button></div>
            <div className="set-row"><span className="set-number">02</span><div><strong>Raver</strong><span>Burial</span></div><time>04:59</time><button className="liked"><Icon name="heart" size={17} /></button></div>
          </div>
        </Section>

        <Section title="Stats" note="Numbers first. No decorative boxes.">
          <div className="stat-strip">
            {[["148", "SHOWS"], ["9", "YEARS"], ["312", "ARTISTS"], ["18", "CITIES"], ["4.2", "AVG RATING"]].map(([n, l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}
          </div>
        </Section>

        <Section title="Overlays & states">
          <div className="states-grid">
            <div className="modal-demo">
              <div className="modal-head"><div><span>NEW ENTRY</span><strong>Add a show</strong></div><button><Icon name="x" /></button></div>
              <Field label="ARTIST OR EVENT" placeholder="Start typing..." />
              <div className="modal-actions"><Button variant="text">Cancel</Button><Button variant="primary">Continue</Button></div>
            </div>
            <div className="empty-state"><div className="empty-icon"><Icon name="music" size={22} /></div><strong>Your diary starts here</strong><p>Add the first show you remember. It doesn’t have to be recent.</p><Button variant="secondary" icon="plus">Add a show</Button></div>
          </div>
        </Section>
      </main>
      {toast && <div className="toast"><span><Icon name="check" size={15} /></span><p><strong>Show added</strong><small>Björk · Alexandra Palace</small></p><button onClick={() => setToast(false)}><Icon name="x" size={16} /></button></div>}
    </div>
  );
}

function PublicHeader() {
  return <header className="public-header page-width"><Logo /><nav><Button variant="text">Sign in</Button><Button variant="primary">Create account</Button></nav></header>;
}

function LandingPage() {
  return (
    <div className="landing-page">
      <PublicHeader />
      <main>
        <section className="hero page-width">
          <span className="eyebrow">YOUR LIVE MUSIC DIARY</span>
          <h1>Every show you’ve<br />ever been to.</h1>
          <p>Afterset is a diary for live music. Log the nights, keep the details, see the whole story.</p>
          <div><Button variant="primary">Create account</Button><Button>See a sample profile</Button></div>
        </section>
        <section className="cover-wall">
          <div className="cover-grid">{shows.map((_, i) => <Cover key={i} index={i} size="large" photo={[1, 4, 8, 11, 15, 17].includes(i)} />)}</div>
        </section>
        <section className="feature-columns page-width">
          <article><span>01</span><h2>Diary</h2><p>Every show, in order, with ratings and notes.</p></article>
          <article><span>02</span><h2>Lists</h2><p>Rank your best sets, venues, festivals.</p></article>
          <article><span>03</span><h2>Stats</h2><p>Artists, cities and songs heard live, counted for you.</p></article>
        </section>
      </main>
      <footer className="site-footer page-width"><Logo /><span>Made for the nights worth remembering.</span><nav><a href="#">About</a><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Instagram</a></nav></footer>
    </div>
  );
}

function GoogleMark() {
  return <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.7H9v3.2h4.8a4 4 0 0 1-1.8 2.7v2.1h2.8c1.7-1.5 2.8-3.8 2.8-6.3Z"/><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 5.9-2.2l-2.8-2.2c-.8.5-1.8.8-3.1.8-2.3 0-4.3-1.6-5-3.7H1.1v2.2A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M4 10.7a5.4 5.4 0 0 1 0-3.4V5.1H1.1A9 9 0 0 0 1.1 13Z"/><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.4 3.4 1.3L15 2.3A8.8 8.8 0 0 0 1.1 5.1L4 7.3c.7-2.1 2.7-3.7 5-3.7Z"/></svg>;
}

function AuthPage() {
  const [mode, setMode] = useState<"create" | "signin">("create");
  const [stage, setStage] = useState<"email" | "code">("email");
  return (
    <div className="auth-page">
      <div className="auth-logo"><Logo /></div>
      <div className="auth-card">
        {stage === "email" ? <>
          <div className="auth-title"><span>{mode === "create" ? "JOIN AFTERSET" : "WELCOME BACK"}</span><h1>{mode === "create" ? "Create your account" : "Sign in to Afterset"}</h1><p>{mode === "create" ? "Start keeping the nights you’ll want to remember." : "Your live archive is waiting for you."}</p></div>
          <button className="google-button"><GoogleMark />Continue with Google</button>
          <div className="divider"><span>or</span></div>
          <Field label="EMAIL ADDRESS" placeholder="you@example.com" />
          <Button variant="primary" onClick={() => setStage("code")}>Continue with email</Button>
          <p className="auth-switch">{mode === "create" ? "Already have an account?" : "New to Afterset?"} <button onClick={() => setMode(mode === "create" ? "signin" : "create")}>{mode === "create" ? "Sign in" : "Create account"}</button></p>
        </> : <>
          <button className="back-link" onClick={() => setStage("email")}>← Back</button>
          <div className="mail-icon"><Icon name="music" /></div>
          <div className="auth-title centered"><span>ONE LAST STEP</span><h1>Check your email</h1><p>We sent a 6-digit code to <strong>noor@example.com</strong></p></div>
          <label className="field"><span>VERIFICATION CODE</span><input className="code-input" inputMode="numeric" maxLength={6} placeholder="000000" /></label>
          <Button variant="primary">Verify email</Button>
          <p className="auth-switch">Didn’t get it? <button>Resend code</button></p>
        </>}
      </div>
      <p className="auth-legal">By continuing, you agree to our Terms and Privacy Policy.</p>
    </div>
  );
}

function OnboardingPage() {
  const [step, setStep] = useState(1);
  return (
    <div className="onboarding-page">
      <header><Logo /><button>Save & exit</button></header>
      <main className="onboarding-card">
        <div className="progress-head"><span>SET UP YOUR PROFILE</span><code>{step} OF 3</code></div>
        <div className="progress"><i style={{ width: `${step * 33.33}%` }} /></div>
        {step === 1 && <div className="step-content">
          <div className="step-title"><h1>Pick a username</h1><p>This is how people will find you on Afterset.</p></div>
          <Field label="USERNAME" placeholder="noor" success />
          <div className="url-preview"><span>YOUR PROFILE</span><code>afterset.app/<strong>noor</strong></code></div>
          <Field label="DISPLAY NAME" placeholder="Noor Ahmad" />
          <Button variant="primary" onClick={() => setStep(2)}>Continue</Button>
        </div>}
        {step === 2 && <div className="step-content">
          <div className="step-title"><h1>About you</h1><p>A little context for the names and nights.</p></div>
          <div className="avatar-upload"><div>NA<button><Icon name="upload" size={15} /></button></div><span><strong>Add a profile photo</strong><small>JPG or PNG, up to 5MB</small></span></div>
          <label className="field"><span>HOME CITY</span><span className="input-wrap"><Icon name="search" size={17} /><input defaultValue="London" /></span></label>
          <div className="city-result"><strong>London</strong><span>United Kingdom</span><Icon name="check" size={15} /></div>
          <Button variant="primary" onClick={() => setStep(3)}>Continue</Button>
          <Button variant="text" onClick={() => setStep(3)}>Skip for now</Button>
        </div>}
        {step === 3 && <div className="step-content">
          <div className="step-title"><h1>Bring your history</h1><p>Turn old lists and memories into your Afterset diary.</p></div>
          <div className="import-card active"><div className="import-icon">S</div><p><strong>Import from setlist.fm</strong><span>Bring in your attended shows</span></p><i><Icon name="check" size={13} /></i></div>
          <Field label="SETLIST.FM USERNAME" placeholder="Your username" mono />
          <div className="import-card"><div className="import-icon"><Icon name="upload" size={18} /></div><p><strong>Upload a CSV</strong><span>Import your own spreadsheet</span></p><Icon name="chevron" size={16} /></div>
          <div className="import-card"><div className="import-icon"><Icon name="plus" size={18} /></div><p><strong>Start fresh</strong><span>Add shows one by one</span></p><Icon name="chevron" size={16} /></div>
          <Button variant="primary">Finish setup</Button>
        </div>}
        <div className="step-dots">{[1, 2, 3].map(n => <button key={n} onClick={() => setStep(n)} className={n === step ? "active" : ""}>{n}</button>)}</div>
      </main>
    </div>
  );
}

const pages = [
  "Components", "Landing", "Auth", "Onboarding", "Home", "Add show", "Manual",
  "Entry", "Diary", "Profile", "Show", "Artist", "Venue", "Lists",
  "Want to see", "Search", "Stats", "Settings", "States",
] as const;
type Page = typeof pages[number];

export default function App() {
  const [page, setPage] = useState<Page>("Components");
  return (
    <>
      <div className="showcase-switcher">
        <span>AFTERSET</span>
        {pages.map(item => <button key={item} className={page === item ? "active" : ""} onClick={() => setPage(item)}>{item}</button>)}
      </div>
      {page === "Components" && <ComponentsPage />}
      {page === "Landing" && <LandingPage />}
      {page === "Auth" && <AuthPage />}
      {page === "Onboarding" && <OnboardingPage />}
      {page === "Home" && <HomeScreen />}
      {page === "Add show" && <AddShowScreen />}
      {page === "Manual" && <ManualScreen />}
      {page === "Entry" && <EntryScreen />}
      {page === "Diary" && <DiaryScreen />}
      {page === "Profile" && <ProfileScreen />}
      {page === "Show" && <ShowScreen />}
      {page === "Artist" && <ArtistScreen />}
      {page === "Venue" && <VenueScreen />}
      {page === "Lists" && <ListsScreen />}
      {page === "Want to see" && <WantScreen />}
      {page === "Search" && <SearchScreen />}
      {page === "Stats" && <StatsScreen />}
      {page === "Settings" && <SettingsScreen />}
      {page === "States" && <StatesScreen />}
    </>
  );
}
