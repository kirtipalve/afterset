"use client";

import Link from "next/link";

/** Section tabs styled like the Figma Diary collection tabs, as links so each section has its own URL. */
export function SubNav({ label, items, active }: { label: string; items: { label: string; href: string }[]; active: string }) {
  return (
    <nav aria-label={label} className="mt-3 mb-6 flex flex-wrap gap-x-[clamp(11px,5vw,32px)] font-regular text-ink lg:mt-4">
      {items.map((item) => (
        <Link key={item.label} href={item.href} scroll={false} aria-current={item.label === active ? "page" : undefined}
          className="relative inline-flex min-h-11 cursor-pointer items-center text-[12px] whitespace-nowrap text-muted after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-transparent hover:text-ink aria-[current=page]:font-strong aria-[current=page]:font-bold aria-[current=page]:text-ink aria-[current=page]:after:bg-ice sm:text-[14px]">
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
