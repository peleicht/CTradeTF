import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { redirectServerToLogin } from "@/lib/client";
import { validateJWTSC } from "@/lib/server/auth";
import { hasBan, hasRole } from "@/lib/shared/user";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
	title: "Seller Signup Ready",
	description: "Please check your email to confirm your signup."
};

export default async function DoConfirm() {
	const user = await validateJWTSC();
	if (!user) redirectServerToLogin("/sell/confirm");
	if (hasRole(user, ERoles.SELLER)) redirect("/dashboard");
	if (hasBan(user, EBans.SELLING)) redirect("/");

	return (
		<Card className="mt-8 flex w-full flex-col text-center">
			<CardHeader className="text-brand dark:text-primary-400 text-2xl font-bold">Seller Signup Ready</CardHeader>
			<CardContent>
				<p>Please check your email to confirm your signup.</p>
				<p className="text-muted-foreground mt-2 italic">
					Note: If you do not receive an email from us, please check your spam folder. If you still do not see an email from us, please contact our support
					team.
				</p>
			</CardContent>
		</Card>
	);
}
