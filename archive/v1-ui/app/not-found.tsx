import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-3xl flex-col justify-center px-6">
      <div className="font-mono text-xs uppercase tracking-[0.3em] text-ink-300">Error 404</div>
      <h1 className="mt-3 font-display text-giant font-extrabold uppercase">
        Encore <span className="font-serif font-normal normal-case italic text-pink">cancelled.</span>
      </h1>
      <p className="mt-4 max-w-md text-lg text-cream/70">This page left before the last song.</p>
      <Link href="/" className="mt-8 w-fit rounded-full bg-lime px-5 py-3 font-display text-sm font-extrabold uppercase text-ink">
        Back to the front row
      </Link>
    </div>
  );
}
