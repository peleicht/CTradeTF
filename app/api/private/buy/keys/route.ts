import { calculateFullKeyPaymentInfo } from "@/api/controllers/sale";
import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import MongoConfig from "@/mongo/MongoConfig";
import { KeyPricePaymentInfo } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT();

		let cents = Number(request.nextUrl.searchParams.get("cents"));
		if (!cents || isNaN(cents)) throw "Invalid cents";

		const balance_first = Boolean(request.nextUrl.searchParams.get("balance_first"));
		const balance_used = balance_first ? Math.min(cents, user.balance) : 0;

		const key_price = await MongoConfig.getConfig<number>("offer_key_price");

		const [total_keys, full_from_balance] = calculateFullKeyPaymentInfo(cents, key_price, balance_used);

		const result: KeyPricePaymentInfo = {
			keys: total_keys,
			from_balance: full_from_balance
		};

		return NextResponse.json(result);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
