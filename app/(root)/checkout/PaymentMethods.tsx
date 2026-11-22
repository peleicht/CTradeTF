"use client";

import { ItemTraits } from "@/item/shared/types";
import { MIN_CARD_CHECKOUT, MIN_PAYPAL_CHECKOUT } from "@/lib/shared/config";
import { CryptoType, PaymentMethod, stripe_payment_methods } from "@/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { AiOutlineDollarCircle } from "react-icons/ai";
import { FaBitcoin, FaEthereum, FaStar } from "react-icons/fa6";
import { RiXrpLine } from "react-icons/ri";
import { SiLitecoin, SiTether } from "react-icons/si";
import { TbBrandBinance } from "react-icons/tb";
import { useCartContext, useUserContext } from "../components/Providers";
import { payment_methods, PaymentMethodDisplay } from "./CheckoutBox";

const crypto_section_options = [
	{
		section_name: "Bitcoin",
		items: [
			{
				key: "BTC",
				label: "BTC",
				icon: <FaBitcoin className="text-xl" />
			},
			{
				key: "BTC_LIGHTNING",
				label: "Lightning",
				icon: <FaBitcoin className="text-xl" />
			}
		]
	},
	{
		section_name: "Binance Smart Chain (BEP20)",
		items: [
			{
				key: "USDT-BSC",
				label: "Tether",
				icon: <SiTether className="text-xl" />
			},
			{
				key: "USDC-BSC",
				label: "USD Coin",
				icon: <AiOutlineDollarCircle className="text-xl" />
			},
			{
				key: "BUSD",
				label: "BUSD",
				icon: <TbBrandBinance className="text-xl" />
			}
		]
	},
	{
		section_name: "Arbitrum",
		items: [
			{
				key: "USDT-ARBITRUM",
				label: "Tether",
				icon: <SiTether className="text-xl" />
			},
			{
				key: "USDC-ARBITRUM",
				label: "USD Coin",
				icon: <AiOutlineDollarCircle className="text-xl" />
			}
		]
	},
	{
		section_name: "Ethereum ERC-20",
		items: [
			{
				key: "ETH",
				label: "Ethereum",
				icon: <FaEthereum className="text-xl" />
			},
			{
				key: "ETH_USDT",
				label: "Tether",
				icon: <SiTether className="text-xl" />
			},
			{
				key: "ETH_USDC",
				label: "USD Coin",
				icon: <AiOutlineDollarCircle className="text-xl" />
			}
		]
	},
	{
		section_name: "Litecoin",
		items: [
			{
				key: "LTC",
				label: "Litecoin",
				icon: <SiLitecoin className="text-xl" />
			}
		]
	},
	{
		section_name: "Ripple",
		items: [
			{
				key: "XRP",
				label: "XRP",
				icon: <RiXrpLine className="text-xl" />
			}
		]
	}
];
const crypto_options = crypto_section_options.flatMap(section => section.items);

const currency_def_index = [5021, 5002, 5001, 5000];

export default function PaymentMethods(props: {
	total_price: number;
	allowed_payment_methods?: PaymentMethod[];
	initial_payment_method: PaymentMethod;
	onPaymentMethodChange: (method: PaymentMethod) => void;
	onCryptoTypeChange: (type: CryptoType | undefined) => void;
	onBalanceFirstChange?: (balance_first: boolean) => void;
}) {
	const { user } = useUserContext();
	const { checkout_items } = useCartContext();

	const [payment_method, setPaymentMethod] = useState<PaymentMethod>(props.initial_payment_method);
	const [crypto_type, setCryptoType] = useState<CryptoType | undefined>(undefined);

	const [balance_first, setBalanceFirst] = useState(Boolean(user?.balance));

	useEffect(() => {
		if (paymentMethodDisabledReason(payment_method)) {
			const new_payment_method = payment_methods.find(method => !paymentMethodDisabledReason(method.value))!.value;
			setPaymentMethod(new_payment_method);
			if (new_payment_method == "crypto") setCryptoType("USDC-BSC");
		}
	}, [props.total_price]);

	useEffect(() => {
		props.onPaymentMethodChange(payment_method);
		if (payment_method == "balance") setBalanceFirst(true);
		else if (stripe_payment_methods.includes(payment_method)) setBalanceFirst(false);
	}, [payment_method]);
	useEffect(() => {
		props.onCryptoTypeChange(crypto_type);
	}, [crypto_type]);
	useEffect(() => {
		props.onBalanceFirstChange?.(balance_first);
	}, [balance_first]);

	return (
		<div className="flex flex-col gap-3">
			<div className="mt-4 flex w-full flex-row flex-wrap gap-2">
				{payment_methods
					.filter(method => props.allowed_payment_methods?.includes(method.value) ?? true)
					.map(method => (
						<PaymentButton key={method.value} method={method} />
					))}
			</div>

			{(props.allowed_payment_methods?.includes("balance") ?? true) && (
				<div className="mt-2 flex cursor-pointer items-center gap-2">
					<Switch
						id="balance-first"
						checked={balance_first}
						disabled={!user?.balance || payment_method == "balance" || stripe_payment_methods.includes(payment_method)}
						onCheckedChange={checked => setBalanceFirst(checked === true)}
					/>
					<Label htmlFor="balance-first">Use balance first</Label>
				</div>
			)}
		</div>
	);

	function PaymentButton({ method }: { method: PaymentMethodDisplay }) {
		const [disabled_reason, setDisabledReason] = useState<string | undefined>(user ? paymentMethodDisabledReason(method.value) : undefined);
		const [is_recommended, setIsRecommended] = useState<boolean>(false);

		useEffect(() => {
			setDisabledReason(paymentMethodDisabledReason(method.value));
			setIsRecommended(getRecommendedPaymentMethod() === method.value);
		}, [user]);

		const button =
			method.value === "crypto" ? (
				<CryptoDropdown />
			) : (
				<div className="relative">
					<Button
						className={cn(
							"border-primary w-full border-2",
							payment_method === method.value ? "bg-primary text-primary-foreground hover:bg-primary/80 border-0" : "text-brand"
						)}
						variant={payment_method === method.value ? "default" : "outline"}
						size="md"
						disabled={disabled_reason !== undefined}
						onClick={() => {
							setPaymentMethod(method.value);
							setCryptoType(undefined);
						}}
					>
						<span className="flex flex-row items-center gap-2">
							{method.icon} {method.text}
						</span>
					</Button>

					{is_recommended && (
						<Tooltip>
							<TooltipTrigger asChild>
								<div className="absolute -top-1.5 -right-1">
									<FaStar className="text-md pointer-events-none text-yellow-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]" />
								</div>
							</TooltipTrigger>
							<TooltipContent>Recommended</TooltipContent>
						</Tooltip>
					)}
				</div>
			);

		if (!disabled_reason) {
			return <div className="w-full md:w-1/5">{button}</div>;
		}

		return (
			<Tooltip>
				<TooltipTrigger asChild>
					<div className="w-full md:w-1/5">{button}</div>
				</TooltipTrigger>
				<TooltipContent side={method.value !== "keys" ? "top" : "bottom"}>{disabled_reason}</TooltipContent>
			</Tooltip>
		);
	}

	function getRecommendedPaymentMethod(): PaymentMethod | undefined {
		if (user && user.balance >= props.total_price) return "balance";
		if (props.total_price > 1500) return "card";
	}

	function paymentMethodDisabledReason(method: PaymentMethod) {
		switch (method) {
			case "balance":
				if (user && user.balance < props.total_price) return "Not enough balance";
				return;
			case "paypal":
				if (props.total_price < MIN_PAYPAL_CHECKOUT)
					return "Minimum PayPal payment is $" + (MIN_PAYPAL_CHECKOUT / 100).toFixed(2) + ". Try adding funds to your balance first.";
				return;
			case "card":
			case "afterpay":
			case "cashapp":
				if (props.total_price < MIN_CARD_CHECKOUT)
					return "Minimum payment is $" + (MIN_CARD_CHECKOUT / 100).toFixed(2) + ". Try adding funds to your balance first.";
				return;
			case "keys":
				if (keyCheckoutDisabled()) return "Cannot buy these items with keys";
				return;
		}
	}
	function keyCheckoutDisabled() {
		return !checkout_items.generic_items.some(item => !isCurrency(item.item)) && !checkout_items.specific_items.some(item => !isCurrency(item.item));
	}
	function isCurrency(item: ItemTraits) {
		return (!item.quality || item.quality == 6) && item.craftable !== false && currency_def_index.includes(item.def_index!);
	}

	function CryptoDropdown() {
		const selected_option = crypto_type ? crypto_options.find(option => option.key === crypto_type) : undefined;

		return (
			<Select
				value={payment_method === "crypto" && crypto_type ? crypto_type : undefined}
				onValueChange={value => {
					if (payment_method != "crypto") setPaymentMethod("crypto");
					setCryptoType(value as CryptoType);
				}}
			>
				<SelectTrigger
					className={cn(
						"data-placeholder:text-brand w-full justify-center border-2",
						payment_method === "crypto" && "bg-primary! text-primary-foreground border-0"
					)}
					chevronClassName={payment_method === "crypto" ? "text-primary-foreground" : "text-brand"}
					aria-label="Select crypto type"
				>
					<SelectValue
						placeholder={
							<span className="flex flex-row items-center justify-center gap-2">
								<FaBitcoin className="text-xl" /> Crypto
							</span>
						}
					>
						{payment_method === "crypto" && selected_option ? (
							<span className="flex w-full flex-row items-center justify-center gap-2">
								{selected_option.icon} {selected_option.label}
							</span>
						) : undefined}
					</SelectValue>
				</SelectTrigger>
				<SelectContent className="max-h-100 min-w-64">
					{crypto_section_options.map(section => (
						<SelectGroup key={section.section_name}>
							<SelectLabel>{section.section_name}</SelectLabel>
							{section.items.map(item => (
								<SelectItem key={item.key} value={item.key}>
									<div className="flex w-full flex-row items-center gap-2">
										{item.icon} {item.label}
									</div>
								</SelectItem>
							))}
						</SelectGroup>
					))}
				</SelectContent>
			</Select>
		);
	}
}
