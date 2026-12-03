import Sophia from "@/components/sophia";
import { routeMetadata } from "@/lib/site-metadata";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  return routeMetadata("/" + path.map(encodeURIComponent).join("/"));
}
export default function Page() {
  return <Sophia />;
}
