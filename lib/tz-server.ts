import { cookies } from "next/headers";
import { safeTimeZone, TZ_COOKIE } from "./tz";

/** The user's IANA time zone, from the cookie set by <TimezoneSync />. */
export async function getUserTimeZone(): Promise<string> {
  const store = await cookies();
  return safeTimeZone(store.get(TZ_COOKIE)?.value);
}
