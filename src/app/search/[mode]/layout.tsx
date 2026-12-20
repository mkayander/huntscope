import { notFound } from "next/navigation";
import { Shell } from "../shell";
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ mode: string }>;
}) {
  const { mode } = await params;
  if (mode !== "demo" && mode !== "local") notFound();
  return (
    <Shell key={mode} demo={mode === "demo"}>
      {children}
    </Shell>
  );
}
