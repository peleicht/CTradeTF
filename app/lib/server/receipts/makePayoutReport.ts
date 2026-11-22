import { prettyText } from "@/item/client";
import { loadFontsIfNotLoaded } from "@/lib/server/receipts/font_loader";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import { CryptoPayoutInfo, IAddress, IPayout, PayoutStatus } from "@/types";
import { readFile } from "fs";
import PDFMake from "pdfmake";
import { TDocumentDefinitions } from "pdfmake/interfaces";
import { promisify } from "util";
import { formatCentsToDollar } from "../../shared/util";
import { logo_path } from "./receipt_assets";
const readFileAsync = promisify(readFile);

let logo = "";

export async function makePayoutReport(payout: IPayout) {
	loadFontsIfNotLoaded();

	const [_, address, sales] = await Promise.all([
		(async () => {
			if (!logo) logo = await readFileAsync(logo_path).then(data => data.toString());
			return logo;
		})(),
		getAddress(payout),
		Sale.getPayoutAssociatedSales(payout.steam_id, payout.timestamp, payout.amount)
	]);

	const docDefinition: TDocumentDefinitions = {
		info: {
			title: "Payment Receipt " + payout.timestamp,
			author: "CTradeTF, LLC",
			subject: "Payout Report",
			creator: "CTradeTF, LLC",
			producer: "CTradeTF, LLC"
		},
		language: "en",
		content: [
			{
				columns: [[{ text: "PAYOUT REPORT", style: "header" }], [{ svg: logo, width: 40, alignment: "right" }]]
			},
			"\n",
			{
				columns: [
					[
						{ text: "Payout ID", style: "lightText" },
						{ text: "Payout initiated", style: "lightText" },
						{ text: "Payout method", style: "lightText" },
						{ text: "Status", style: "lightText" }
					],
					[
						{ text: payout._id.toString(), style: "lightText" },
						{ text: new Date(payout.timestamp).toUTCString(), style: "lightText" },
						{ text: prettyText(payout.method), style: "lightText" },
						{ text: PayoutStatus[payout.status], style: "boldText" }
					]
				]
			},
			"\n",
			"\n",
			{
				columns: [
					[
						{ text: "CTradeTF, LLC", style: "subheader" },
						{ text: "1111B S Governors Ave STE 21767", style: "lightText" },
						{ text: "Dover, DE 19904", style: "lightText" },
						{ text: "support@ctrade.tf", style: "lightText" }
					],
					[{ text: "Payout to", style: "subheader" }, ...(address ? addressToColumn(address) : []), { text: "SteamID " + payout.steam_id, style: "lightText" }]
				]
			},
			"\n",
			"\n",
			{ text: "Payout of money to the specified party regarding the following sales:", style: "lightText" },
			"\n",
			{
				table: {
					headerRows: 1,
					widths: ["auto", "auto", "*", "auto", "auto", "auto"],
					body: [
						[
							{ text: "Date", style: "tableHeader" },
							{ text: "QTY", style: "tableHeader" },
							{ text: "Name", style: "tableHeader" },
							{ text: "Unit Price", style: "tableHeader" },
							{ text: "Unit Fee", style: "tableHeader" },
							{ text: "Total", style: "tableHeader" }
						],
						...sales.flatMap(sale =>
							sale.items.map(item => [
								{ text: new Date(sale.timestamp).toUTCString().substring(5), style: "lightText" },
								{ text: String(item.ids.length), style: "lightText" },
								{ text: item.item.name, style: "lightText" },
								{ text: formatCentsToDollar(item.price_per_item), style: "lightText" },
								{ text: formatCentsToDollar(item.fee_per_item), style: "lightText" },
								{ text: formatCentsToDollar((item.price_per_item - item.fee_per_item) * item.ids.length), style: "lightText" }
							])
						)
					]
				}
			},
			"\n",
			{
				columns: [
					[],
					[],
					[],
					[],
					[
						{ text: "Total proceeds: ", style: "boldRightText" },
						{ text: " " },
						{ text: "Payout requested: ", style: "boldRightText" },
						{ text: "Payout fee: ", style: "boldRightText" },
						{ text: "Payout Total: ", style: "boldRightText" }
					],
					[
						{ text: formatCentsToDollar(sales.reduce((acc, sale) => acc + sale.cents - sale.fee, 0)), style: "boldRightText" },
						{ text: " " },
						{ text: formatCentsToDollar(payout.amount), style: "boldRightText" },
						{ text: formatCentsToDollar(payout.fee), style: "boldRightText" },
						{ text: formatCentsToDollar(payout.amount - payout.fee), style: "boldRightText" }
					]
				]
			},
			"\n",
			"\n",
			"\n",
			"\n",
			{ text: "Thank you for your business!", style: "lightText", alignment: "center" }
		],
		styles: {
			header: { fontSize: 16, bold: true, margin: [0, 0, 0, 10] },
			subheader: { fontSize: 10, bold: true, margin: [0, 5, 0, 5] },
			lightText: { fontSize: 10, color: "#3d3d3d" },
			boldText: { fontSize: 10, bold: true, color: "#3d3d3d" },
			boldRightText: { fontSize: 10, bold: true, color: "#3d3d3d", alignment: "right", noWrap: true },
			tableHeader: { fillColor: "#86a9c6" },
			totalText: { fontSize: 10, bold: true, margin: [0, 10, 0, 0], alignment: "right" }
		},
		defaultStyle: { font: "Inter", color: "#1f1f1f" }
	};

	return PDFMake.createPdf(docDefinition).getBuffer();
}

async function getAddress(payout: IPayout): Promise<IAddress | undefined> {
	const user = await User.getUserBySteamId(payout.steam_id);

	const address: IAddress = { name: payout.steam_id };
	if (user?.address) Object.assign(address, user.toJSON().address);

	if (payout.method == "paypal") {
		if (!address.email) address.email = payout.email;
	}

	if (payout.method == "crypto" && payout.info) {
		const info = payout.info as CryptoPayoutInfo;
		if (address.line_1) {
			if (address.line_2) address.line_3 = `${payout.currency} (${info.crypto_network}) - ${info.crypto_address}`;
			else {
				address.line_2 = `${payout.currency} (${info.crypto_network})`;
				address.line_3 = info.crypto_address;
			}
		} else {
			address.line_1 = `${payout.currency} (${info.crypto_network})`;
			address.line_2 = info.crypto_address;
		}
	}

	return address;
}
function addressToColumn(address: IAddress) {
	const col = [{ text: address.name, style: "lightText" }];

	if (address.line_1) col.push({ text: address.line_1, style: "lightText" });
	if (address.line_2) col.push({ text: address.line_2, style: "lightText" });
	if (address.line_3) col.push({ text: address.line_3, style: "lightText" });
	if (address.email) col.push({ text: address.email, style: "lightText" });

	return col;
}
