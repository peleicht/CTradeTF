import { getStaticItemInfo } from "@/api/controllers/item";
import { handleAPIError } from "@/lib/server";
import { NextRequest, NextResponse } from "next/server";

export const revalidate = 10;

export async function GET(request: NextRequest, props: { params: Promise<{ sku: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		const response = await getStaticItemInfo(params.sku);
		return NextResponse.json(response);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
