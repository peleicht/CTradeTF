import { searchItems } from "@/api/controllers/listings";
import { handleAPIError } from "@/lib/server";
import { NextRequest, NextResponse } from "next/server";

/**
 * Gets items as specified by the search query.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const body = await request.json();
		const resp = await searchItems(body);
		return NextResponse.json(resp);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
