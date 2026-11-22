"use server";

import { logServerActionError } from "@/lib/server";
import Origin from "@/mongo/Origin";

export async function trackVisit(params: { origin?: string; referred_by?: string }) {
	try {
		if (params.origin) await Origin.incrementOrigin(params.origin);

		if (params.referred_by) {
			await Origin.incrementOrigin("referral");
			await Origin.incrementOrigin(params.referred_by);
		}
	} catch (err) {
		await logServerActionError("track_visit_fail", err);
	}
}
