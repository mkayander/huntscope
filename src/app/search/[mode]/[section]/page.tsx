"use client";
import { useParams, notFound } from "next/navigation";
import { features } from "../../features";
export default function Page() {
  const { section } = useParams<{ section: string }>();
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
