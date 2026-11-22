import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import MongoConfig from "@/mongo/MongoConfig";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		let configs = await MongoConfig.getAllNonSensitiveConfigs();

		return NextResponse.json(configs);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
