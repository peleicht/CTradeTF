import { handleAPIError } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import MongoItem from "@/mongo/MongoItem";
import { PersonalUserInfo } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest, props: { params: Promise<{ sku: string }> }): Promise<NextResponse> {
	const params = await props.params;

	let user: PersonalUserInfo | undefined = undefined;
	try {
		user = await validateJWTUserless();
	} catch {}

	if (!user) return NextResponse.json([]);

	try {
		const resp = await MongoItem.getUserItemCountsByPriceSKU(user.steam_id, params.sku);
		return NextResponse.json(resp);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
