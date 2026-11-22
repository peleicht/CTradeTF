import { handleAPIError } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import { makeReceipt } from "@/lib/server/receipts/makeReceipt";
import { NextRequest, NextResponse } from "next/server";
import Sale from "@/mongo/Sale";
import { hasRole } from "@/lib/shared/user";
import ERoles from "@/types/enums/ERoles";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const params = request.nextUrl.searchParams;
		const timestamp = parseInt(params.get("timestamp")!);
		if (!timestamp) throw "Invalid timestamp";

		const sale = await Sale.findOne({ timestamp });
		if (!sale || (sale.buyer != user.steam_id && !hasRole(user, ERoles.MODERATOR))) throw "Sale not found";

		const receipt = Buffer.from(await makeReceipt(sale));

		return new NextResponse(receipt);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
