export interface BotData {
	bot_id: number;
	steam_id: string;
	trade_url: string;
	domain: string;
}

let bot_data: BotData[];
if (process.env.NODE_ENV !== "production") {
	bot_data = [
		{
			bot_id: 1,
			steam_id: "76561199031474642",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1071208914&token=7lkSR5-K",
			domain: "localhost:3002"
		}
	];
} else {
	bot_data = [
		{
			bot_id: 1,
			steam_id: "76561199591440178",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1631174450&token=W10PDkIi",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 2,
			steam_id: "76561199591254863",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1630989135&token=NHgGmQtM",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 3,
			steam_id: "76561199596906639",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1636640911&token=5xQ0acMo",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 4,
			steam_id: "76561199597840757",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1637575029&token=i7NfqndD",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 5,
			steam_id: "76561199598078342",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1637812614&token=4OEJ-y0t",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 6,
			steam_id: "76561199597642316",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1637376588&token=jrdpNqRN",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 7,
			steam_id: "76561199604932148",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1644666420&token=4_TfiLOg",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 8,
			steam_id: "76561199603951646",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1643685918&token=DyCUz4dM",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 9,
			steam_id: "76561199604567792",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1644302064&token=61XttDg-",
			domain: "bots.ctrade.tf"
		},
		{
			bot_id: 10,
			steam_id: "76561199604411486",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1644145758&token=yhYNezka",
			domain: "bots.ctrade.tf"
		}
		/* {
			bot_id: 11,
			steam_id: "76561199604070246",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1643804518&token=98ShluhP",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 12,
			steam_id: "76561199605165951",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1644900223&token=fFoNaYII",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 13,
			steam_id: "76561199605119998",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1644854270&token=EdDUczEN",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 14,
			steam_id: "76561199604991842",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1644726114&token=i7ocfcTI",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 15,
			steam_id: "76561199612066964",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1651801236&token=uyx4WGZW",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 16,
			steam_id: "76561199611413912",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1651148184&token=wVYw21-1",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 17,
			steam_id: "76561199611484407",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1651218679&token=SCb97LTm",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 18,
			steam_id: "76561199611420040",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1651154312&token=23uwU9bs",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 19,
			steam_id: "76561199612254789",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1651989061&token=KDFqUJ1q",
			domain: "bots2.ctrade.tf"
		},
		{
			bot_id: 20,
			steam_id: "76561199612102394",
			trade_url: "https://steamcommunity.com/tradeoffer/new/?partner=1651836666&token=J0rZbJv8",
			domain: "bots2.ctrade.tf"
		} */
	];
}

export default new Map<number, BotData>(bot_data.map(bot => [bot.bot_id, bot]));
