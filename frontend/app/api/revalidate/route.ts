/**
 * POST /api/revalidate
 *
 * Called by the daily fetch workflow after the pipeline upserts. Expires every
 * cache that reads job data so the next visitor gets fresh numbers.
 *
 * Without this, a time-based cache (`revalidate: 900`) serves its stale value to
 * the first visitor after it expires and only refreshes in the background. On a
 * low-traffic site that stale value can be days old, which made the KPI strip
 * show "Last updated 3 days ago · pipeline may be delayed" on a healthy pipeline.
 *
 * Auth: `Authorization: Bearer <REVALIDATE_SECRET>`. Fails closed (503) when the
 * secret isn't configured.
 */

import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { JOBS_CACHE_TAG } from "@/lib/cacheTags";

function isAuthorized(header: string | null, secret: string): boolean {
  const given    = Buffer.from(header ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "revalidation not configured" }, { status: 503 });
  }
  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // { expire: 0 }: never serve the stale entry — the next request waits for fresh data.
  revalidateTag(JOBS_CACHE_TAG, { expire: 0 });
  // ISR pages/routes with their own `revalidate` TTL.
  revalidatePath("/trends");
  revalidatePath("/api/radar");

  return NextResponse.json({ revalidated: true, at: new Date().toISOString() });
}
