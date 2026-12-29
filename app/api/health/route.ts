import { jsonSuccess } from "@/lib/api-utils";
import { pingMongo } from "@/lib/db/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const status = await pingMongo();
  const response = jsonSuccess(
    {
      ok: status.ok,
      storage: status.mode,
      ...(status.latencyMs !== undefined ? { latencyMs: status.latencyMs } : {}),
    },
    status.ok ? 200 : 503
  );
  return response;
}
