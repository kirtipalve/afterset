"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { FigmaScreen } from "@/components/figma/Frame";
import Stats from "@/components/figma/Stats";
import { Loading, NotFoundBlock, Screen, useProfile } from "@/components/Shell";

/** /[username]/stats[/YEAR]?section=dna|numbers|wrapped[&play=YEAR] */
export default function StatsPage() {
  const params = useParams<{ username: string; year?: string[] }>();
  const { lib, owner, status } = useProfile(params.username);
  const raw = params.year?.[0];
  if (status === "loading") return <Loading />;
  if (!lib || (raw && (!/^\d{4}$/.test(raw) || params.year!.length > 1)))
    return (
      <Screen>
        <NotFoundBlock {...(!lib ? { title: "No one here by that name.", body: "Check the link, or the profile may be private." } : {})} />
      </Screen>
    );
  return (
    <FigmaScreen>
      <Suspense>
        <Stats lib={lib} owner={owner} u={lib.user.username} scope={raw ? Number(raw) : "all"} />
      </Suspense>
    </FigmaScreen>
  );
}
