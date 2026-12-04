import Sophia from "@/components/sophia";
import { routeMetadata } from "@/lib/site-metadata";
import { notFound } from "next/navigation";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  return routeMetadata("/" + path.map(encodeURIComponent).join("/"));
}
export default async function Page({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const pages = [
    "my-arenas",
    "paths",
    "sophia",
    "leaderboard",
    "activity",
    "groups",
    "leagues",
    "battles",
    "radar",
    "profile",
    "integrations",
    "transactions",
    "networks",
  ];
  if (
    !(path.length === 1 && pages.includes(path[0])) &&
    !(
      path.length === 2 &&
      ["arena", "invite"].includes(path[0]) &&
      path[1].length <= 100
    )
  )
    notFound();
  return <Sophia />;
}
