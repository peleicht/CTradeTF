import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import OverviewItem from "@/mongo/OverviewItem";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 180;

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		// assign each item.r to a random number
		await OverviewItem.updateMany({}, [
			{
				$set: {
					r: { $floor: { $multiply: [{ $rand: {} }, 1000000] } }
				}
			}
		]);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
