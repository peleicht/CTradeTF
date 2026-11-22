"use client";

import { useUserContext } from "@/(root)/components/Providers";
import { waitFor } from "@/lib/shared/util";
import { Spinner } from "@/components/ui/spinner";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Redirect({ order_id }: { order_id: string }) {
	const { user } = useUserContext();
	const router = useRouter();

	const [redirecting, setRedirecting] = useState(false);

	useEffect(() => {
		if (user) {
			setRedirecting(true);
			(async () => {
				await waitFor(3);
				router.push(`/checkout/done/${order_id}`);
			})();
		}
	}, []);

	if (redirecting) {
		return (
			<div className="flex flex-row items-center gap-4">
				<Spinner />
				<p>Redirecting...</p>
			</div>
		);
	}

	return <p>You can close this page now.</p>;
}
