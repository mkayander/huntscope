"use client";
import { useParams, notFound, useRouter } from "next/navigation";
import { features } from "../../features";
import { useEffect } from "react";
import { useWorkspace } from "../../shell";
function Resume() {
  const { w, base } = useWorkspace();
  const router = useRouter();
  const target = base + (w.profiles.length ? "/today" : "/profile");
  useEffect(() => {
    router.replace(target);
  }, [router, target]);
  return <p>Opening search…</p>;
}
export default function Page() {
  const { section } = useParams<{ section: string }>();
  if (section === "resume") return <Resume />;
  const feature = features.find((f) => f.slug === section);
  if (!feature) notFound();
  return (
    <>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">
        {feature.name}
      </h1>
      <feature.View />
    </>
  );
}
