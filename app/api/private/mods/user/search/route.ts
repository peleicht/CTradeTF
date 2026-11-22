import { RETURN_USER_COUNT } from "@/api/config";
import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import User from "@/mongo/User";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const name = request.nextUrl.searchParams.get("name")?.trim();
		const sort = request.nextUrl.searchParams.get("sort")?.trim();
		const reversed = request.nextUrl.searchParams.get("reversed") === "true";
		const page = Number(request.nextUrl.searchParams.get("page")) || 0;
		const count = Number(request.nextUrl.searchParams.get("count")) || RETURN_USER_COUNT;

		const users = await User.search(name || "", sort || "", reversed, page * count, count);

		return NextResponse.json(users);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
