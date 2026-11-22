import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import bots from "@/resources/bots";
import { BotItemCount } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";

class BotItemCounter {
	private bots: BotItemCount[] = [];
	private ready = false;

	addItems(bot_id: number, count: number) {
		if (!this.ready) return;

		const index = this.bots.findIndex(b => b.bot_id === bot_id);
		if (index !== -1) {
			this.bots[index].count += count;
		}
	}

	async getRandomLeastFullBot(min_free = 2000): Promise<number> {
		if (!this.ready) await this.init();

		// get 2 bots with enough free space
		const least_full_bots = [];
		for (const bot of this.bots) {
			if (4000 - bot.count >= min_free) least_full_bots.push(bot.bot_id);
			if (least_full_bots.length >= 2) break;
		}

		if (least_full_bots.length == 0) {
			// if no bots have enough free space, try again with less free space
			const next_free = min_free / 2;
			if (next_free < 300) {
				// pick random if bots really full
				const bot_ids = Array.from(bots.keys());
				return bot_ids[Math.floor(Math.random() * bot_ids.length)];
			}

			return this.getRandomLeastFullBot(next_free);
		}

		// pick a random bot from the least full bots
		return least_full_bots[Math.floor(Math.random() * least_full_bots.length)];
	}

	private async init() {
		for (let bot_id of bots.keys()) {
			this.bots.push({
				bot_id,
				count: 0
			});
		}

		const bot_items = await MongoItem.getBotItemCount();
		for (const bot_item of bot_items) {
			const index = this.bots.findIndex(b => b.bot_id === bot_item.bot_id);
			if (index !== -1) this.bots[index].count = bot_item.count;
		}

		this.ready = true;
	}
}

export default new BotItemCounter();
