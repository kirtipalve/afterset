"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import Diary from "@/components/figma/Diary";
import { FigmaScreen } from "@/components/figma/Frame";
import { Loading, NotFoundBlock, Screen, useProfile } from "@/components/Shell";

export default function DiaryPage() {
  const { username } = useParams<{ username: string }>();
  const { lib, owner, status } = useProfile(username);
  if (status === "loading") return <Loading />;
  if (!lib)
    return (
      <Screen>
        <NotFoundBlock title="No one here by that name." body="Check the link, or the profile may be private." />
      </Screen>
    );
  return (
    <FigmaScreen>
      <Suspense>
        <Diary lib={lib} owner={owner} u={lib.user.username} />
      </Suspense>
    </FigmaScreen>
  );
}
