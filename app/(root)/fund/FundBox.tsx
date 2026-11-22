"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { showNotificationError } from "@/lib/client";
import { cn } from "@/lib/utils";
import { CryptoType, PaymentMethod } from "@/types";
import { useState } from "react";
import BottomCheckout from "../checkout/BottomCheckout";
import PaymentMethods from "../checkout/PaymentMethods";
import TextInput from "../components/TextInput";
import { addBalance } from "./actions";
import { customAmountInvalid } from "./shared";
import { waitFor } from "@/lib/shared/util";
import { isRedirectError } from "next/dist/client/components/redirect-error";

const amounts = [10, 25, 50, 100, 250, 500];

export default function FundBox() {
	const [payment_method, setPaymentMethod] = useState<PaymentMethod>("card");
	const [crypto_type, setCryptoType] = useState<CryptoType | undefined>(undefined);
	const [amount, setAmount] = useState<number>(0);

	const [using_custom_amount, setUsingCustomAmount] = useState(false);

	const [agreed_to_tos, setAgreedToTos] = useState(true);
	const [complete_clicked, setCompleteClicked] = useState(false);

	const can_submit = Boolean(amount && payment_method && !(using_custom_amount && customAmountInvalid(amount)));

	return (
		<div className="mb-8 flex w-full flex-col-reverse gap-6 lg:flex-row">
			<Card className="w-full">
				<CardContent>
					<div className="flex flex-row">
						<p className="mr-3 text-4xl">1</p>

						<div className="w-full">
							<p className="text-lg">Select an amount to add to your balance</p>
							<div className="mt-3 flex flex-row flex-wrap gap-4">
								{amounts.map(amt => (
									<Button
										key={amt}
										variant={amt == amount && !using_custom_amount ? "default" : "outline"}
										size="lg"
										className="border-2 text-lg md:w-1/5"
										onClick={() => {
											setAmount(amt);
											setUsingCustomAmount(false);
										}}
									>
										${amt}
									</Button>
								))}

								<TextInput
									placeholder="Custom"
									type="number"
									value={using_custom_amount && amount ? String(amount) : ""}
									startContent={<span className={cn("text-lg", using_custom_amount ? "text-primary-foreground" : "")}>$</span>}
									isInvalid={using_custom_amount && amount ? Boolean(customAmountInvalid(amount)) : false}
									errorMessage={using_custom_amount && amount ? customAmountInvalid(amount) : undefined}
									onValueChange={value => setAmount(Number(value))}
									onFocus={() => {
										setAmount(0);
										setUsingCustomAmount(true);
									}}
									onBlur={() => {
										if (amount == 0) setUsingCustomAmount(false);
									}}
									className="h-12 cursor-pointer md:w-1/5"
									classNames={{
										input: cn("text-center md:text-lg h-full placeholder:text-base", using_custom_amount && "text-primary-foreground "),
										inputWrapper: cn(
											"rounded-lg border-2 border-border dark:border-input h-full bg-transparent",
											using_custom_amount ? "bg-primary! text-primary-foreground" : ""
										)
									}}
								/>
							</div>

							<Separator className="my-6" />
						</div>
					</div>

					<div className="flex flex-row">
						<p className="mr-3 text-4xl">2</p>
						<div className="w-full">
							<p className="text-lg">Payment Method</p>
							<PaymentMethods
								total_price={1000}
								allowed_payment_methods={["card", "paypal", "cashapp", "afterpay", "crypto"]}
								initial_payment_method={payment_method}
								onPaymentMethodChange={m => {
									setPaymentMethod(m);
									if (m != "crypto") setCryptoType(undefined);
								}}
								onCryptoTypeChange={setCryptoType}
							/>

							<Separator className="my-6" />
						</div>
					</div>

					<BottomCheckout
						payment_method={payment_method}
						balance_first={false}
						total_price={can_submit ? amount * 100 : 0}
						total_keys={0}
						agreed_to_tos={agreed_to_tos}
						setAgreedToTos={setAgreedToTos}
						key_request_loading={false}
						is_loading={complete_clicked}
						onComplete={add}
					/>
				</CardContent>
			</Card>
		</div>
	);

	async function add() {
		setCompleteClicked(true);

		try {
			const error = await addBalance(amount * 100, payment_method!, crypto_type);
			if (error) showNotificationError(error);
		} catch (err) {
			if (!isRedirectError(err)) {
				showNotificationError("An error occurred while adding balance. Please try again later.");
				console.error(err);
			}
		}

		await waitFor(3);
		setCompleteClicked(false);
	}
}
