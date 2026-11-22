import Logs from "@/mongo/Logs";
import { PayoutDocument } from "@/mongo/Payout";
import { CryptoPayoutInfo, IPayout, PayoutStatus } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { CdpClient, EvmServerAccount } from "@coinbase/cdp-sdk";
import { createPublicClient, http, parseUnits, PublicClient } from "viem";
import { base } from "viem/chains";

const token_contract_addresses = [
	{
		token: "usdc",
		contract_address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
	},
	{
		token: "eth",
		contract_address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE"
	}
];

class Coinbase {
	client: CdpClient;
	account?: EvmServerAccount;
	public_client: PublicClient;

	constructor() {
		this.client = new CdpClient({
			apiKeyId: process.env.COINBASE_API_KEY_ID,
			apiKeySecret: process.env.COINBASE_API_KEY,
			walletSecret: process.env.COINBASE_WALLET_SECRET
		});

		this.public_client = createPublicClient({
			chain: base,
			transport: http()
		}) as PublicClient;
	}

	async getAccount() {
		if (this.account) return this.account;

		this.account = await this.client.evm.getOrCreateAccount({ name: "CTrade" });
		return this.account;
	}

	/**
	 * Get the wallet address of the account. Valid address for the BASE network (USDC and ETH).
	 * @returns wallet address
	 */
	async getWalletAddress() {
		const account = await this.getAccount();
		return account.address;
	}

	/**
	 * Get the balance of a given token. In normal token amount, not in wei/cents!
	 * @param token - The token to get the balance of. Defaults to USDC.
	 * @returns balance in normal token amount, not in wei/cents
	 */
	async getBalance(token: "usdc" | "eth" = "usdc") {
		const account = await this.getAccount();
		const balances = await account.listTokenBalances({ network: "base" });

		const token_balance = balances.balances.find(b => b.token.contractAddress === token_contract_addresses.find(t => t.token === token)?.contract_address);
		if (!token_balance) throw new Error(`${token} balance not found`);

		return Number(token_balance.amount.amount) / 10 ** token_balance.amount.decimals;
	}

	/**
	 * Send USDC given the specified payout.
	 */
	async send(payout: IPayout) {
		const account = await this.getAccount();

		const info = payout.info as CryptoPayoutInfo;
		const usdc_amount = info.converted_currency_estimate! - info.fee_estimate!;

		return await account.transfer({
			to: info.crypto_address as `0x${string}`,
			amount: parseUnits(usdc_amount.toString(), 6),
			token: "usdc",
			network: "base" // info.crypto_network!.toLowerCase() as "base" // currently only base is supported
		});
	}
}

const coinbase = new Coinbase();
export default coinbase;

/**
 * Make a single coinbase payout. Caller must have claimed PENDING -> SENDING.
 * Persists the tx hash before waiting for the receipt so a timeout cannot trigger a second send.
 */
export async function makeCoinbasePayout(payout: PayoutDocument) {
	const info = payout.info as CryptoPayoutInfo;

	try {
		if (!info.tx_hash) {
			const coinbase_balance = await coinbase.getBalance();
			if (coinbase_balance < info.converted_currency_estimate!) {
				payout.status = PayoutStatus.PENDING;
				payout.locked = false;
				await payout.save();
				return;
			}

			if (payout.status === PayoutStatus.PENDING) {
				payout.status = PayoutStatus.SENDING;
				await payout.save();
			}

			const result = await coinbase.send(payout);
			info.tx_hash = result.transactionHash;
			payout.markModified("info");
			await payout.save();
		}

		const receipt = await coinbase.public_client.waitForTransactionReceipt({
			hash: info.tx_hash as `0x${string}`
		});

		payout.status = PayoutStatus.SENT;
		if (!payout.data) payout.data = {};
		payout.data.receipt = receipt;
		payout.markModified("data");
		await payout.save();

		Logs.log(payout.steam_id, "coinbase_payout_success", payout._id.toString());
		return { transactionHash: info.tx_hash };
	} catch (err) {
		// only reopen if nothing was broadcast; a hash means the chain already has the transfer
		if (!info.tx_hash && payout.status === PayoutStatus.SENDING) {
			payout.status = PayoutStatus.PENDING;
			payout.locked = false;
			await payout.save();
		}

		Logs.log(payout.steam_id, "coinbase_payout_fail", err, ELogLevel.ERROR);
	}
}
