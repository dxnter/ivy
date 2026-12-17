import { docsLlms } from "../lib/source.server.ts";
import type { Route } from "./+types/llms.mdx.ts";

export async function loader({ params }: Route.LoaderArgs) {
  return (
    (await docsLlms.serve(`/${params["*"]}`)) ??
    new Response(null, { status: 404 })
  );
}
