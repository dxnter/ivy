import { docsLlms } from "../lib/source.server.ts";

export async function loader() {
  return (
    (await docsLlms.serve("/llms.txt")) ?? new Response(null, { status: 404 })
  );
}
