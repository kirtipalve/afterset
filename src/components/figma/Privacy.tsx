import type { ReactNode } from "react";

/**
 * Privacy policy. Written from what the code does: keep it in step when data handling changes
 * (providers/supabase.ts, store.tsx, api/artists/search, settings Delete account and Export).
 */
export const CONTACT_EMAIL = "kirtipalve284@gmail.com";
const UPDATED = "14 December 2026";

const h2 = "mt-9 font-heavy text-[22px] leading-tight font-extrabold tracking-[-.02em]";
const p = "mt-3 text-[15px] leading-[1.65] text-muted";
const li = "mt-2 text-[15px] leading-[1.6] text-muted";

function List({ children }: { children: ReactNode }) {
  return <ul className="mt-3 list-disc ps-5 marker:text-ice">{children}</ul>;
}

const Mail = () => <a className="text-ice underline underline-offset-2 hover:text-ink" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function Privacy() {
  return (
    <article className="max-w-[680px] pb-10">
      <h1 className="font-heavy text-[35px] leading-[1.15] font-extrabold tracking-[-.04em] lg:text-[43px]">Privacy</h1>
      <p className="mt-2 text-[13px] text-muted">Last updated {UPDATED}</p>
      <p className={p}>
        Afterset is a personal diary of the live music you go to. This page explains what it stores, who can see it, and how to remove it. Afterset has no ads,
        no analytics and no tracking, and never sells or shares your data for marketing.
      </p>

      <h2 className={h2}>What Afterset stores</h2>
      <List>
        <li className={li}><strong className="text-ink">From Google sign-in:</strong> your name, email address and profile picture. Google never shares your password with Afterset.</li>
        <li className={li}><strong className="text-ink">Your profile:</strong> username, display name, bio, home city, pronouns and profile photo, if you add them.</li>
        <li className={li}>
          <strong className="text-ink">What you log:</strong> shows (artist or festival, date, city, venue), ratings, reviews, favourite songs and moments, tags, ticket details, lists,
          artists you want to see, photos, and the names of people you went with.
        </li>
        <li className={li}>
          <strong className="text-ink">People:</strong> who you follow, who follows you, follow requests, accounts you block, and the Afterset users you tag as having
          gone to a show with you.
        </li>
      </List>
      <p className={p}>“Try the demo” stores nothing on our servers. The sample diary and anything you add to it stay in your browser.</p>

      <h2 className={h2}>Who can see it</h2>
      <List>
        <li className={li}>
          <strong className="text-ink">Your profile is public by default.</strong> Anyone with the link to your profile can see your diary, reviews, photos, public lists and stats.
          Anyone signed in can follow you.
        </li>
        <li className={li}>
          <strong className="text-ink">If you make your profile private</strong> in Settings → Privacy, only you and the followers you approve can see your diary, reviews,
          photos, public lists, stats and bio. Your username, display name, profile photo and follower counts stay visible so people can find you and ask to follow.
        </li>
        <li className={li}>People can find you by searching for your username. Afterset never suggests you to others.</li>
        <li className={li}>
          When someone tags you on a show, you choose whether to accept. Once accepted, your username appears on their entry to anyone who can see it. You can remove
          yourself at any time, and nothing is added to your own diary.
        </li>
        <li className={li}>Blocking someone removes any follows and tags between you, and stops them seeing your profile while they are signed in.</li>
        <li className={li}>Lists you mark as private are only visible to you.</li>
        <li className={li}>Uploaded photos are stored at web addresses that anyone with the exact address can open, even when your profile is private.</li>
        <li className={li}>
          Show details you log (the show’s name, date, city, venue and artists) go into a shared catalogue that anyone can read. Your name, ratings and reviews are not part of it.
        </li>
      </List>

      <h2 className={h2}>Services Afterset uses</h2>
      <List>
        <li className={li}><strong className="text-ink">Supabase</strong> stores your data and photos and handles sign-in.</li>
        <li className={li}><strong className="text-ink">Vercel</strong> hosts the site and keeps standard technical logs, such as IP addresses, for running and securing it.</li>
        <li className={li}><strong className="text-ink">Google</strong> provides sign-in.</li>
        <li className={li}>
          <strong className="text-ink">Spotify</strong>, if artist suggestions are turned on: the artist name you type is sent from our server to Spotify to find matching artists.
          Nothing about you is sent with it.
        </li>
      </List>

      <h2 className={h2}>Your browser</h2>
      <p className={p}>
        Afterset keeps your sign-in session, the demo diary and your sound setting in your browser’s local storage. There are no advertising or tracking cookies.
      </p>

      <h2 className={h2}>Your choices</h2>
      <List>
        <li className={li}>Edit or delete any show, review, photo or list at any time.</li>
        <li className={li}>Download everything as CSV or JSON in Settings → Privacy → Your data.</li>
        <li className={li}>Settings → Account → Delete account removes your diary, reviews, photos, lists and friends from Afterset.</li>
        <li className={li}>
          To also remove your sign-in record, your username and the uploaded photo files, email <Mail /> from the address you sign in with. It will be done within 30 days.
        </li>
      </List>

      <h2 className={h2}>Children</h2>
      <p className={p}>Afterset is not meant for children under 13, and does not knowingly collect their data.</p>

      <h2 className={h2}>Changes and contact</h2>
      <p className={p}>If this policy changes, the date at the top will change too. Questions or requests: <Mail />.</p>
    </article>
  );
}
