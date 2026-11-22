export function customAmountInvalid(amount: number) {
	if (!amount || isNaN(amount)) return "Invalid amount.";

	if (amount < 5) return "Minimum amount is $5.";
	if (amount > 100000) return "Maximum amount is $100.000.";

	if (amount % 1 !== 0) return "Must be a whole number.";
}
