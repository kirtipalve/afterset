import { useState, type ReactNode } from "react";
import concertSheet from "./assets/concert-contact-sheet.png";

const names = [
  "Tyler, The Creator", "Fred again.. & Skrillex", "RÜFÜS DU SOL", "Circoloco",
  "Calvin Harris", "Governors Ball 2026", "ODESZA", "Tomorrowland 2025",
];
const toneNames = ["rose", "slate", "olive", "terra", "plum", "teal", "ochre", "blue"];

function Glyph({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 4.5 4.5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />,
    star: <path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    drag: <path d="M8 7h8M8 12h8M8 17h8" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    upload: <><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M4 15v5h16v-5" /></>,
    photo: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 15-4-4L6 20" /></>,
    note: <><path d="M5 3h14v18H5z" /><path d="M8 8h8M8 12h8" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Logo() { return <div className="logo">afterset<span>.</span></div>; }

function Btn({ children, primary, icon, onClick }: { children: ReactNode; primary?: boolean; icon?: string; onClick?: () => void }) {
  return <button className={`ps-btn ${primary ? "primary" : ""}`} onClick={onClick}>{icon && <Glyph name={icon} size={16} />}{children}</button>;
}

function SignedNav() {
  return <>
    <header className="ps-nav"><div className="ps-nav-inner"><Logo /><nav><button className="active">Home</button><button>Diary</button><button>Lists</button><button>Stats</button></nav><label><Glyph name="search" size={16} /><input placeholder="Search Afterset" /></label><Btn primary icon="plus">Add a show</Btn><div className="ps-avatar">NV</div></div></header>
    <nav className="ps-mobile-nav"><button>⌂<span>Home</span></button><button>▤<span>Diary</span></button><button className="add"><Glyph name="plus" /></button><button>☷<span>Lists</span></button><button>○<span>Profile</span></button></nav>
  </>;
}

function MiniCover({ index = 0, size = "md", photo = false, label }: { index?: number; size?: "xs" | "sm" | "md" | "lg"; photo?: boolean; label?: string }) {
  return <div className={`ps-cover ${size} tone-${toneNames[index % toneNames.length]}`}>
    {photo && <div className="ps-cover-photo" style={{ backgroundImage: `url(${concertSheet})`, backgroundPosition: `${(index % 3) * 50}% ${index % 2 ? 100 : 0}%` }} />}
    <strong>{label || names[index % names.length]}</strong><small>{index % 2 ? "28 AUG 2026 · NEW YORK" : "15 JUN 2026 · LONDON"}</small>
  </div>;
}

function Stars({ value = "5.0", compact = false }: { value?: string; compact?: boolean }) {
  const half = value.includes(".5");
  return <span className={`ps-stars ${compact ? "compact" : ""}`}>{[0,1,2,3,4].map((n) => <Glyph key={n} name="star" size={compact ? 12 : 15} />)}{!compact && <b>{value}</b>}{half && <i>½</i>}</span>;
}

function PageHead({ eyebrow, title, count, action, children }: { eyebrow?: string; title: string; count?: string; action?: ReactNode; children?: ReactNode }) {
  return <div className="ps-page-head"><div>{eyebrow && <span className="ps-kicker">{eyebrow}</span>}<h1>{title}</h1>{count && <p>{count}</p>}{children}</div>{action}</div>;
}

function Screen({ children, noNav = false }: { children: ReactNode; noNav?: boolean }) {
  return <div className="product-screen">{!noNav && <SignedNav />}<main className="ps-shell">{children}</main></div>;
}

function StatStrip({ values }: { values: [string, string][] }) {
  return <div className="ps-stats">{values.map(([n,l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}</div>;
}

function ShowRow({ day, name, venue, index, repeat, liked = true }: { day?: string; name: string; venue: string; index: number; repeat?: string; liked?: boolean }) {
  return <div className="ps-show-row">{day && <time>{day}</time>}<MiniCover index={index} size="xs" photo={index % 3 === 1} /><div className="ps-row-copy"><strong>{name}</strong><span>{venue}</span></div><Stars value={index > 1 ? "4.5" : "5.0"} compact />{liked && <span className="liked"><Glyph name="heart" size={15} /></span>}{repeat && <i className="repeat">↻{repeat}</i>}<div className="row-icons"><Glyph name="note" size={14} />≡</div></div>;
}

function SectionTitle({ title, link }: { title: string; link?: string }) {
  return <div className="ps-section-title"><h2>{title}</h2>{link && <button>{link} →</button>}</div>;
}

export function HomeScreen() {
  const upcoming = [
    ["Four Tet NYE", "Alexandra Palace, London", "31 DEC", "IN 18 DAYS"],
    ["Anyma: ÆDEN", "Sphere, Las Vegas", "22 JAN", "IN 40 DAYS"],
  ];
  return <Screen><PageHead eyebrow="WEDNESDAY, 13 DECEMBER" title="Evening, Noor." action={<Btn primary icon="plus">Add a show</Btn>} />
    <section className="ps-section"><SectionTitle title="Going" link="View calendar" /><div className="going-grid">{upcoming.map((x,i) => <article className="going-card" key={x[0]}><MiniCover index={i+4} size="sm" photo /><div><span>{x[3]}</span><strong>{x[0]}</strong><p>{x[1]}</p></div><time>{x[2]}</time></article>)}</div></section>
    <section className="ps-section"><SectionTitle title="Recent" link="Open diary" /><div className="recent-covers">{[0,1,2,3,4,5].map(i => <div key={i}><MiniCover index={i} size="md" photo={i===1||i===4}/><strong>{names[i]}</strong><Stars value={i>2?"4.5":"5.0"} compact /></div>)}</div></section>
    <div className="home-split"><section className="ps-section on-this-day"><SectionTitle title="On this day" /><article><MiniCover index={6} size="sm" photo /><div><span>3 YEARS AGO</span><strong>ODESZA</strong><p>The Gorge Amphitheatre · George</p><button>View memory →</button></div></article></section>
    <section className="ps-section"><SectionTitle title="2026 so far" link="See stats" /><StatStrip values={[["10","SHOWS"],["17","ARTISTS"],["6","CITIES"]]} /></section></div>
  </Screen>;
}

function FlowShell({ step, children, onStep }: { step: number; children: ReactNode; onStep: (n:number)=>void }) {
  return <Screen><div className="sheet-stage"><div className="flow-sheet"><header><div><span>ADD A SHOW</span><strong>{step === 1 ? "Find your show" : step === 2 ? "Choose your sets" : "Your entry"}</strong></div><button><Glyph name="close" /></button></header><div className="flow-progress">{[1,2,3].map(n=><button key={n} className={n<=step?"active":""} onClick={()=>onStep(n)}>{n}</button>)}</div><div className="flow-body">{children}</div></div></div></Screen>;
}

export function AddShowScreen() {
  const [step, setStep] = useState(1);
  const [checked, setChecked] = useState([true,true,false,false,false]);
  if (step === 1) return <FlowShell step={1} onStep={setStep}><label className="ps-large-search"><Glyph name="search" /><input defaultValue="Sónar" placeholder="Artist, festival or venue" /></label><div className="result-list">{["Sónar 2026","Sónar by Night","Sónar Lisboa"].map((n,i)=><button key={n} onClick={()=>setStep(2)}><MiniCover index={i+3} size="xs" /><span><strong>{n}</strong><small>{i?"12–14 Jun 2026 · Fira Montjuïc":"18–20 Jun 2026 · Parc del Fòrum, Barcelona"}</small></span><i>FESTIVAL</i></button>)}</div><button className="manual-link">Can’t find it? <u>Add manually</u></button></FlowShell>;
  if (step === 2) return <FlowShell step={2} onStep={setStep}><div className="chosen-show"><MiniCover index={3} size="sm" /><div><span>18–20 JUN 2026 · BARCELONA</span><strong>Sónar 2026</strong><p>Parc del Fòrum</p></div></div><div className="sets-head"><h2>Which sets did you see?</h2><button onClick={()=>setChecked([true,true,true,true,true])}>Select all</button></div><div className="check-list">{["Bicep","Floating Points","Peggy Gou","Four Tet","Honey Dijon"].map((n,i)=><button key={n} onClick={()=>setChecked(c=>c.map((v,x)=>x===i?!v:v))}><i className={checked[i]?"checked":""}>{checked[i]&&<Glyph name="check" size={13}/>}</i><span><strong>{n}</strong><small>{["FRI · 23:30","SAT · 01:00","SAT · 22:45","SAT · 00:30","SUN · 21:15"][i]}</small></span></button>)}</div><label className="toggle-row"><span><strong>Rate sets</strong><small>Add individual ratings and notes</small></span><input type="checkbox" defaultChecked/><i /></label><div className="flow-footer"><Btn onClick={()=>setStep(1)}>Back</Btn><Btn primary onClick={()=>setStep(3)}>Continue</Btn></div></FlowShell>;
  return <FlowShell step={3} onStep={setStep}><div className="entry-rating"><div><span>YOUR RATING</span><Stars value="4.5" /></div><button className="big-heart"><Glyph name="heart" /></button></div><label className="ps-field"><span>REVIEW</span><textarea placeholder="Write about it…" /></label><TagField label="TAGS" tags={["festival","electronic"]}/><TagField label="WENT WITH" tags={["Maya","Inès"]}/><label className="ps-field"><span>PHOTOS</span><div className="upload-tiles"><button><Glyph name="upload"/><small>Upload</small></button><div className="photo-tile p1"/><div className="photo-tile p2"/></div></label><details className="ticket-details"><summary>Ticket <span>€185 · General admission</span></summary><div className="two-fields"><Field label="PRICE" value="€185"/><Field label="SECTION" value="General admission"/></div></details><div className="flow-footer sticky"><Btn onClick={()=>setStep(2)}>Back</Btn><Btn primary>Save entry</Btn></div></FlowShell>;
}

function Field({ label, value, placeholder }: { label: string; value?: string; placeholder?: string }) {
  return <label className="ps-field"><span>{label}</span><input defaultValue={value} placeholder={placeholder}/></label>;
}
function TagField({ label, tags }: { label:string; tags:string[] }) {
  return <label className="ps-field"><span>{label}</span><div className="ps-tag-field">{tags.map(x=><i key={x}>{x}<Glyph name="close" size={11}/></i>)}<input placeholder="Add…"/></div></label>;
}

export function ManualScreen() {
  const [festival,setFestival]=useState(true);
  return <Screen><div className="narrow-page"><PageHead eyebrow="ADD A SHOW" title="Add manually"><p className="subcopy">Name, date and city are all we need.</p></PageHead><div className="form-stack"><Field label="SHOW NAME" placeholder="Artist or event"/><div className="ps-field"><span>TYPE</span><div className="type-chips">{["Concert","Festival","DJ set","Rave","Gig"].map(x=><button key={x} className={(x==="Festival")===festival?"active":""} onClick={()=>setFestival(x==="Festival")}>{x}</button>)}</div></div><div className="two-fields"><Field label="START DATE" value="18 Jun 2026"/>{festival&&<Field label="END DATE" value="20 Jun 2026"/>}</div><Field label="VENUE" value="Parc del Fòrum"/><Field label="CITY" value="Barcelona, Spain"/><TagField label="ARTISTS" tags={["Bicep","Floating Points"]}/><Btn primary>Continue</Btn></div></div></Screen>;
}

const setArtists = ["Swedish House Mafia","Charlotte de Witte","Boris Brejcha","Anyma"];
export function EntryScreen() {
  const [open,setOpen]=useState(0);
  return <Screen><div className="entry-page"><div className="entry-hero"><MiniCover index={7} size="lg" photo/><div><span className="ps-kicker">NOOR’S ENTRY</span><h1>Tomorrowland 2025</h1><p>25–27 Jul 2025 · De Schorre, Boom, Belgium</p><div className="entry-meta"><Stars/><span className="liked"><Glyph name="heart"/></span></div><div className="owner-actions"><Btn>Edit</Btn><Btn>Add to list</Btn><Btn>Share</Btn></div></div></div><p className="big-review">Like walking into a fairytale someone built for ravers. SHM closing the mainstage, fireworks reflecting in the lake.</p>
    <section className="ps-section"><SectionTitle title="Sets" /><div className="set-accordion">{setArtists.map((n,i)=><div key={n}><button onClick={()=>setOpen(i)}><span>{String(i+1).padStart(2,"0")}</span><strong>{n}</strong><Stars value={["5.0","4.5","4.0","5.0"][i]} compact/><Glyph name="chevron" size={16}/></button>{open===i&&<div className="setlist"><p>{i===0?"Don’t You Worry Child with fireworks":"One of the best sets of the weekend."}</p>{["Greyhound","Moth To A Flame","Don’t You Worry Child"].map((s,j)=><span key={s}>{String(j+1).padStart(2,"0")}<strong>{s}</strong>{j<2&&<i title="Heard live before">↻</i>}</span>)}</div>}</div>)}</div></section>
    <section className="ps-section"><SectionTitle title="Photos" /><div className="entry-photos"><div className="ep1"/><div className="ep2"/><div className="ep3"/></div></section>
    <section className="ps-section details"><SectionTitle title="Details" /><dl><div><dt>WENT WITH</dt><dd><i className="person">L</i><i className="person">M</i>Leo, Maya</dd></div><div><dt>TICKET</dt><dd>€390 · Weekend pass</dd></div><div><dt>TAGS</dt><dd><i>festival</i><i>belgium</i></dd></div></dl><button>Show details →</button></section></div></Screen>;
}

const diaryRows = [
  ["28","Fred again.. & Skrillex","Barclays Center, New York","5"],
  ["15","RÜFÜS DU SOL","The Gorge Amphitheatre, George","2"],
  ["03","Circoloco","DC-10, Ibiza",""],
  ["01","Calvin Harris","Ushuaïa, Ibiza",""],
];
export function DiaryScreen() {
  const [grid,setGrid]=useState(false);
  return <Screen><PageHead title="Diary" count="32 shows" action={<div className="view-toggle"><button className={!grid?"active":""} onClick={()=>setGrid(false)}>☷</button><button className={grid?"active":""} onClick={()=>setGrid(true)}>▦</button></div>}/><div className="filter-row">{["Year","Type","Rating","Artist","Venue","City","Tag"].map(x=><button key={x}>{x}⌄</button>)}</div><div className="month-head"><span>AUGUST 2026</span><b>4 SHOWS</b></div>{grid?<div className="diary-grid">{[0,1,2,3,4,5,6,7,0,2,5,6].map((i,n)=><div key={n}><MiniCover index={i} size="md" photo={n%3===1}/><strong>{names[i]}</strong><span>{n+1} AUG 2026</span></div>)}</div>:<div className="diary-list">{diaryRows.map((r,i)=><ShowRow key={r[1]} day={r[0]} name={r[1]} venue={r[2]} index={i} repeat={r[3]}/>)}</div>}</Screen>;
}

export function ProfileScreen() {
  return <Screen><div className="profile-head"><div className="profile-avatar">NV</div><div><span>@noor · New York</span><h1>Noor Vance</h1><p>Chasing basslines across time zones.</p></div><div className="profile-actions"><Btn>Edit profile</Btn><Btn>Share</Btn></div></div><StatStrip values={[["32","SHOWS"],["47","ARTISTS"],["10","THIS YEAR"]]}/><div className="profile-tabs">{["Profile","Diary","Reviews","Lists","Want to see","Stats"].map((x,i)=><button className={i===0?"active":""} key={x}>{x}</button>)}</div><section className="ps-section"><SectionTitle title="Top four"/><div className="top-four">{["ODESZA","Fred again.. Four Tet & Skrillex","Tomorrowland 2025","RÜFÜS DU SOL"].map((x,i)=><MiniCover key={x} index={i+3} size="md" photo={i===0||i===3} label={x}/>)}</div></section><section className="ps-section"><SectionTitle title="Recent" link="View diary"/><div className="recent-covers compact">{[0,1,2,3,4,5,6,7].map(i=><div key={i}><MiniCover index={i} size="sm" photo={i%3===0}/><Stars compact value="5.0"/></div>)}</div></section><div className="profile-columns"><section className="ps-section"><SectionTitle title="Recent reviews"/>{[1,6].map(i=><article className="review-card" key={i}><MiniCover index={i} size="xs" photo/><div><strong>{names[i]}</strong><Stars compact/><p>{i===1?"Pure pressure from the first track. The room never came down.":"The Gorge at sunset looked almost unreal. Every detail landed."}</p></div></article>)}</section><section className="ps-section"><SectionTitle title="Lists"/>{["Sunset sets, ranked","Every warehouse I’ve danced in"].map((x,i)=><article className="list-card" key={x}><div>{[0,1,2,3].map(n=><MiniCover key={n} index={n+i} size="xs"/>)}</div><span><strong>{x}</strong><small>{i? "12 shows":"6 shows · Ranked"}</small></span></article>)}</section></div></Screen>;
}

function EntityHero({ title, sub, type, square = false }: { title:string; sub:string; type?:string; square?:boolean }) {
  return <div className="entity-hero"><div className={square?"artist-photo":"entity-cover"}>{square?<div className="ps-cover-photo" style={{backgroundImage:`url(${concertSheet})`,backgroundPosition:"50% 100%"}}/>:<MiniCover index={5} size="md" photo/>}</div><div>{type&&<span className="type-badge">{type}</span>}<h1>{title}</h1><p>{sub}</p></div></div>;
}
export function ShowScreen() {
  return <Screen><EntityHero title="Coachella 2026" sub="10–12 Apr 2026 · Empire Polo Club, Indio, US" type="FESTIVAL"/><article className="your-entry"><span><Glyph name="check" size={15}/></span><div><strong>You went</strong><p>Rated 5 stars · 12 April 2026</p></div><Stars compact/><button>View entry →</button></article><section className="ps-section"><SectionTitle title="Lineup"/><div className="lineup-grid">{["Fred again..","Charli xcx","The xx","FKA twigs","Four Tet","Blood Orange","Arca","Turnstile"].map((x,i)=><div key={x}><i>{x.slice(0,1)}{i<4&&<span><Glyph name="check" size={10}/></span>}</i><strong>{x}</strong><small>{i<4?"YOU SAW":"LINEUP"}</small></div>)}</div></section><section className="ps-section"><SectionTitle title="Setlists"/><div className="setlist-card"><header><strong>Fred again..</strong><span>12 APR · OUTDOOR THEATRE</span></header>{["Kyle (i found you)","Rumble","Delilah (pull me out of this)","adore u","Marea (we’ve lost dancing)"].map((x,i)=><p key={x}><span>{String(i+1).padStart(2,"0")}</span>{x}{i<3&&<i>↻</i>}</p>)}</div></section></Screen>;
}
export function ArtistScreen() {
  return <Screen><EntityHero title="Fred again.." sub="House · London, UK" square/><section className="ps-section"><SectionTitle title="You and Fred again.."/><StatStrip values={[["5","TIMES SEEN"],["25 FEB 23","FIRST"],["28 AUG 26","LATEST"],["5.0","AVG SET"]]}/></section><div className="entity-columns"><section className="ps-section"><SectionTitle title="Songs heard live"/><ol className="rank-list">{["Delilah (pull me out of this)","Rumble","adore u","Marea (we’ve lost dancing)","Jungle"].map((x,i)=><li key={x}><span>{i+1}</span><strong>{x}</strong><b>×{[4,3,2,2,1][i]}</b></li>)}</ol></section><section className="ps-section"><SectionTitle title="Your shows"/><div>{[0,1,2,3,4].map((i)=><ShowRow key={i} name={["Fred again.. & Skrillex","Coachella 2026","Ally Pally","Glastonbury 2024","Fred again.."][i]} venue={["Barclays Center, New York","Empire Polo Club, Indio","Alexandra Palace, London","Worthy Farm, Pilton","Madison Square Garden, New York"][i]} index={i}/>)}</div></section></div></Screen>;
}
export function VenueScreen() {
  return <Screen><PageHead eyebrow="VENUE" title="The Gorge Amphitheatre"><p className="subcopy">George, Washington, United States</p></PageHead><div className="map-panel"><span className="pin">●</span><i>GEORGE</i><b>COLUMBIA RIVER</b></div><StatStrip values={[["2","VISITS"],["5.0","AVG RATING"],["2 SEP 2023","FIRST VISIT"]]}/><section className="ps-section"><SectionTitle title="Your shows here"/><ShowRow name="ODESZA" venue="2 Sep 2023 · The Last Goodbye Finale" index={6}/><ShowRow name="RÜFÜS DU SOL" venue="15 Aug 2026 · Inhale / Exhale Tour" index={2}/></section></Screen>;
}

export function ListsScreen() {
  const [edit,setEdit]=useState(false);
  const listItems=["ODESZA · The Gorge","Fred again.. · Glastonbury","Bicep · Primavera Sound","RÜFÜS DU SOL · Sundream","Four Tet · Lost Village","Jamie xx · Coachella"];
  if(edit)return <Screen><div className="narrow-page wide"><PageHead eyebrow="LISTS / EDIT" title="Edit list" action={<Btn primary>Save list</Btn>}/><div className="form-stack"><Field label="TITLE" value="Sunset sets, ranked"/><label className="ps-field"><span>DESCRIPTION</span><textarea defaultValue="Golden hour, big feelings, perfect endings."/></label><div className="two-fields toggle-pair"><label><span>RANKED</span><input type="checkbox" defaultChecked/><i/></label><label><span>PUBLIC</span><input type="checkbox" defaultChecked/><i/></label></div><label className="ps-large-search small"><Glyph name="search"/><input placeholder="Add a show"/></label><div className="edit-list">{listItems.slice(0,4).map((x,i)=><div key={x}><Glyph name="drag"/><span>{i+1}</span><MiniCover index={i} size="xs"/><strong>{x}</strong><button><Glyph name="close" size={15}/></button></div>)}</div></div></div></Screen>;
  return <Screen><PageHead eyebrow="LIST BY NOOR" title="Sunset sets, ranked" action={<Btn onClick={()=>setEdit(true)}>Edit list</Btn>}><p className="subcopy">Golden hour, big feelings, perfect endings.</p><span className="list-meta">RANKED · 6 SHOWS</span></PageHead><div className="ranked-shows">{listItems.map((x,i)=><article key={x}><span>{String(i+1).padStart(2,"0")}</span><MiniCover index={i} size="sm" photo={i%3===0}/><div><strong>{x.split(" · ")[0]}</strong><p>{x.split(" · ")[1]} · {15-i} Jun 2026</p><small>{["The sky turned pink exactly as the first note hit.","No one wanted the night to end.","Soft light, heavy bass, perfect crowd.","A whole horizon moving together.","The quietest loud moment.","Desert light and one last song."][i]}</small></div></article>)}</div></Screen>;
}

export function WantScreen() {
  const wants=[["Radiohead","In a field, at night, at full volume","3"],["LCD Soundsystem","Tickets booked for Brooklyn Steel","3"],["Nia Archives","Somewhere small and very loud","2"],["The Chemical Brothers","Outdoor stage, lasers mandatory","2"],["Kendrick Lamar","No note needed","1"]];
  return <Screen><PageHead title="Want to see" count="5 artists"/><label className="add-artist"><Glyph name="plus"/><input placeholder="Add an artist"/></label><div className="want-list">{wants.map((x,i)=><article key={x[0]}><div className="artist-thumb" style={{backgroundPosition:`${i*20}% 50%`}}/><div><strong>{x[0]}</strong><p>{x[1]}</p></div>{i===1&&<b>GOING</b>}<span>{[1,2,3].map(n=><i className={n<=+x[2]?"active":""} key={n}/>)}</span></article>)}</div><button className="collapsed">Seen <Glyph name="check" size={13}/> <span>(3)</span><b>⌄</b></button></Screen>;
}

export function SearchScreen() {
  const [state,setState]=useState<"results"|"empty"|"recent">("results");
  return <Screen><div className="search-page"><label className="search-hero"><Glyph name="search" size={22}/><input value={state==="results"?"gorge":state==="empty"?"xyzabc":""} onChange={()=>{}} placeholder="Search Afterset"/><button onClick={()=>setState("recent")}><Glyph name="close"/></button></label><div className="profile-tabs">{["Shows","Artists","Venues","Lists"].map((x,i)=><button className={i===0?"active":""} key={x}>{x}</button>)}</div>{state==="results"?<><p className="result-count">4 RESULTS FOR “GORGE”</p><div className="search-list">{["RÜFÜS DU SOL","ODESZA","Above & Beyond","The Gorge Amphitheatre"].map((x,i)=><ShowRow key={x} name={x} venue={i===3?"Venue · George, Washington":`${15-i} Aug 2026 · The Gorge Amphitheatre`} index={i}/>)}</div><button className="demo-state" onClick={()=>setState("empty")}>Preview empty state</button></>:state==="empty"?<div className="ps-empty"><Glyph name="search" size={26}/><h2>No results for “xyzabc”</h2><p>Try another artist, show, venue or list.</p><Btn onClick={()=>setState("recent")}>Clear search</Btn></div>:<div className="recent-searches"><SectionTitle title="Recent searches" link="Clear"/>{["Fred again..","The Gorge","Coachella 2026"].map(x=><button key={x}><Glyph name="search" size={15}/>{x}<Glyph name="close" size={14}/></button>)}</div>}</div></Screen>;
}

function Bars({ values, labels, accent = -1 }: { values:number[]; labels:string[]; accent?:number }) {
  return <div className="bars">{values.map((v,i)=><div key={labels[i]}><i><b className={i===accent?"accent":""} style={{width:`${v}%`}}/></i><span>{labels[i]}</span><strong>{Math.round(v/10)}</strong></div>)}</div>;
}
export function StatsScreen() {
  return <Screen><PageHead title="Stats" action={<div className="year-toggle">{["All time","2026","2025","2024"].map((x,i)=><button className={i===0?"active":""} key={x}>{x}</button>)}</div>}/><StatStrip values={[["32","SHOWS"],["47","ARTISTS"],["8","FESTIVALS"],["12","CITIES"],["6","COUNTRIES"]]}/><div className="stats-stack"><section><SectionTitle title="Most seen"/><Bars values={[100,82,60,45,30]} labels={["Fred again..","Four Tet","ODESZA","RÜFÜS DU SOL","Bicep"]}/></section><section><SectionTitle title="Most visited venues"/><Bars values={[100,75,50,50]} labels={["The Gorge","Alexandra Palace","Barclays Center","DC-10"]}/></section><section><SectionTitle title="Shows per month"/><div className="vertical-bars">{["J","F","M","A","M","J","J","A","S","O","N","D"].map((x,i)=><div key={i}><i className={i===7?"accent":""} style={{height:`${[20,30,25,60,50,75,85,100,60,40,25,45][i]}%`}}/><span>{x}</span></div>)}</div></section><section><SectionTitle title="Shows per year"/><Bars values={[32,70,100,84,56]} labels={["2022","2023","2024","2025","2026"]} accent={4}/></section><section><SectionTitle title="Genres"/><div className="genre-bar"><i/><i/><i/><i/></div><div className="legend">{["Electronic 46%","House 28%","Indie 16%","Other 10%"].map(x=><span key={x}>{x}</span>)}</div></section><section><SectionTitle title="Cities"/><div className="map-panel world"><span className="dot d1"/><span className="dot d2"/><span className="dot d3"/><i>NEW YORK · 9</i><b>LONDON · 7</b></div><div className="city-totals"><span>New York <b>9</b></span><span>London <b>7</b></span><span>Los Angeles <b>4</b></span></div></section><section><SectionTitle title="Went with most"/><div className="people-stats">{[["M","Maya","14"],["L","Leo","9"],["I","Inès","6"],["A","Alex","4"]].map(x=><div key={x[1]}><i>{x[0]}</i><strong>{x[1]}</strong><span>{x[2]} shows</span></div>)}</div></section><section><SectionTitle title="Songs heard live most"/><ol className="rank-list">{["Rumble","Delilah (pull me out of this)","adore u","A Moment Apart"].map((x,i)=><li key={x}><span>{i+1}</span><strong>{x}</strong><b>×{[4,4,3,3][i]}</b></li>)}</ol></section><section><SectionTitle title="Listening time"/><div className="estimate"><strong>186</strong><span>HOURS OF MUSIC <i>EST.</i></span></div></section></div></Screen>;
}

export function SettingsScreen() {
  const [tab,setTab]=useState("Profile");
  const tabs=["Profile","Account","Privacy","Import","Export","Delete account"];
  return <Screen><PageHead title="Settings"/><div className="settings-layout"><aside>{tabs.map(x=><button className={tab===x?"active":x==="Delete account"?"danger":""} onClick={()=>setTab(x)} key={x}>{x}<Glyph name="chevron" size={14}/></button>)}</aside><section className="settings-panel"><h2>{tab}</h2>{tab==="Profile"&&<div className="form-stack"><div className="avatar-upload-row"><div>NV</div><Btn>Change photo</Btn></div><Field label="DISPLAY NAME" value="Noor Vance"/><Field label="USERNAME" value="noor"/><label className="ps-field"><span>BIO</span><textarea defaultValue="Chasing basslines across time zones."/></label><Field label="HOME CITY" value="New York, United States"/><Btn primary>Save changes</Btn></div>}{tab==="Account"&&<div className="form-stack"><Field label="EMAIL" value="noor@example.com"/><div className="connected"><span>G</span><div><strong>Google</strong><p>Connected as noor@example.com</p></div><Btn>Disconnect</Btn></div></div>}{tab==="Privacy"&&<label className="toggle-row"><span><strong>Public profile</strong><small>Anyone can see your diary, lists and stats</small></span><input type="checkbox" defaultChecked/><i/></label>}{tab==="Import"&&<div className="form-stack"><Field label="SETLIST.FM USERNAME" value="noorv"/><Btn>Sync shows</Btn><div className="drop-zone"><Glyph name="upload"/><strong>Upload a CSV</strong><p>Drop a file here or choose from your computer.</p><button>Download template</button></div></div>}{tab==="Export"&&<div className="export-options"><p>Take your complete archive with you at any time.</p><Btn>Export CSV</Btn><Btn>Export JSON</Btn></div>}{tab==="Delete account"&&<div className="danger-zone"><p>This permanently deletes your profile, diary, photos and lists.</p><button>Delete my account</button></div>}</section></div></Screen>;
}

export function StatesScreen() {
  const states=[["Home","Your diary starts with one show","Add the first night you remember. It doesn’t need to be recent."],["Diary","No shows yet","Once you add a show, your whole live history will live here."],["Lists","Make your first list","Rank the sets, venues and festivals that stayed with you."],["Want to see","Who’s next?","Keep a quiet list of the artists you still need to see."]];
  return <Screen><PageHead title="Empty & error states" count="Mobile patterns"/><div className="states-showcase">{states.map((x,i)=><article key={x[0]}><span>{x[0]}</span><div className="empty-symbol">{i===0?"01":i===1?"—":i===2?"☷":"+"}</div><h2>{x[1]}</h2><p>{x[2]}</p><Btn primary={i===0}>{i===0?"Add a show":i===1?"Add your first show":i===2?"Create a list":"Add an artist"}</Btn>{i===0&&<Btn>Import history</Btn>}</article>)}<article className="not-found"><span>404</span><strong>404</strong><h2>This show isn’t on the lineup.</h2><p>The page may have moved, or never existed in the first place.</p><Btn>Back home</Btn></article></div><div className="offline-toast"><i>!</i><div><strong>You’re offline</strong><span>Changes will sync when you reconnect.</span></div><button><Glyph name="close" size={15}/></button></div></Screen>;
}
