"use client";

import { useBannerContext, useUserContext } from "@/(root)/components/Providers";
import { isClient } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function KYCReturnPage() {
	const { user } = useUserContext();
	const { banners, removeBanner } = useBannerContext();

	const router = useRouter();
	const [message, setMessage] = useState("");

	const checkVerificationStatus = async () => {
		switch (user?.kyc?.status) {
			case "required":
				setMessage("KYC is required for your order. Please verify your identity to continue.");
				break;
			case "pending":
				setMessage("Your verification is being processed. You will be notified once it's complete.");
				break;
			case "verified":
				setMessage("Your identity has been verified successfully! Your order will be processed shortly.");
				removeBanner(banners, "kyc_required");
				break;
			case "failed":
				setMessage("Identity verification failed. Please try again.");
				break;
			case "cancelled":
				setMessage("Your verification has been cancelled.");
				break;
			case undefined:
				setMessage("Verification is currently not needed for your account.");
				break;
		}
	};

	useEffect(() => {
		const interval = setInterval(() => {
			checkVerificationStatus();
		}, 60000);
		checkVerificationStatus();

		return () => clearInterval(interval);
	}, [user]);

	if (!isClient()) return null;

	return (
		<div className="container mx-auto max-w-3xl px-4 py-8">
			<Card>
				<CardContent className="p-8">
					<div className="text-center">
						<h1 className="mb-4 text-2xl font-bold">KYC Verification</h1>

						{user?.kyc?.status === "verified" && (
							<div className="flex flex-col items-center gap-4">
								<div className="text-6xl text-green-500">✓</div>
								<p className="font-medium text-green-700">{message}</p>
							</div>
						)}

						{["failed", "cancelled"].includes(user?.kyc?.status || "") && (
							<div className="flex flex-col items-center gap-4">
								<div className="text-6xl text-red-500">✗</div>
								<p className="font-medium text-red-700">{message}</p>
							</div>
						)}

						{["pending", "required"].includes(user?.kyc?.status || "") && (
							<div className="flex flex-col items-center gap-4">
								<div className="text-6xl text-yellow-500">⏳</div>
								<p className="font-medium text-yellow-700">{message}</p>
							</div>
						)}

						{user?.kyc?.status === undefined && (
							<div className="flex flex-col items-center gap-2">
								<div className="text-6xl text-gray-500">?</div>
								<p className="font-medium text-gray-700">{message}</p>
							</div>
						)}

						<Button className="mt-4" onClick={() => router.push("/")}>
							Return to Home
						</Button>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
