import { ISale } from "@/types";
import { readFile } from "fs";
import PDFMake from "pdfmake";
import { TDocumentDefinitions } from "pdfmake/interfaces";
import { promisify } from "util";
import { formatCentsToDollar } from "../../shared/util";
import { loadFontsIfNotLoaded } from "./font_loader";
import { logo_path } from "./receipt_assets";
const readFileAsync = promisify(readFile);

let logo = "";

export async function makeReceipt(sale: ISale) {
	loadFontsIfNotLoaded();

	if (!logo) logo = await readFileAsync(logo_path).then(data => data.toString());

	const address = getAddress(sale);

	const docDefinition: TDocumentDefinitions = {
		info: {
			title: "Payment Receipt " + sale.timestamp,
			author: "CTradeTF, LLC",
			subject: "Payment Receipt",
			creator: "CTradeTF, LLC",
			producer: "CTradeTF, LLC"
		},
		language: "en",
		content: [
			{
				columns: [[{ text: "PAYMENT RECEIPT", style: "header" }], [{ svg: logo, width: 40, alignment: "right" }]]
			},
			"\n",
			{
				columns: [
					[
						{ text: "Receipt number", style: "lightText" },
						{ text: "Date of purchase", style: "lightText" }
					],
					[
						{ text: sale._id.toString(), style: "lightText" },
						{ text: new Date(sale.timestamp).toUTCString(), style: "lightText" }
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
					[{ text: "Bill to", style: "subheader" }, ...(address ? addressToColumn(address) : []), { text: "SteamID " + sale.buyer, style: "lightText" }]
				]
			},
			"\n",
			"\n",
			{
				table: {
					headerRows: 1,
					widths: ["auto", "*", "auto", "auto"],
					body: [
						[
							{ text: "QTY", style: "tableHeader" },
							{ text: "Name", style: "tableHeader" },
							{ text: "Unit Price", style: "tableHeader" },
							{ text: "Total", style: "tableHeader" }
						],
						...sale.items.map(item => [
							{ text: String(item.ids.length), style: "lightText" },
							{ text: item.item.name, style: "lightText" },
							{ text: formatCentsToDollar(item.price_per_item), style: "lightText" },
							{ text: formatCentsToDollar(item.price_per_item * item.ids.length), style: "lightText" }
						])
					]
				}
			},
			"\n",
			{ text: "Total: " + formatCentsToDollar(sale.cents), style: "totalText" },
			{ text: "(includes tax)", style: "lightText", alignment: "right" },
			"\n",
			"\n",
			"\n",
			"\n",
			{ text: "Thank you for your purchase!", style: "lightText", alignment: "center" }
		],
		styles: {
			header: { fontSize: 16, bold: true, margin: [0, 0, 0, 10] },
			subheader: { fontSize: 10, bold: true, margin: [0, 5, 0, 5] },
			lightText: { fontSize: 10, color: "#3d3d3d" },
			tableHeader: { fillColor: "#86a9c6" },
			totalText: { fontSize: 10, bold: true, margin: [0, 10, 0, 0], alignment: "right" }
		},
		defaultStyle: { font: "Inter", color: "#1f1f1f" }
	};

	return PDFMake.createPdf(docDefinition).getBuffer();
}

interface IAddress {
	name: string;
	line_1?: string;
	line_2?: string;
	line_3?: string;
	email: string;
}
function getAddress(sale: ISale): IAddress | undefined {
	if (sale.payment.method == "paypal" && sale.payment.payment_data?.payer) {
		const payer = sale.payment.payment_data.payment_source?.paypal || sale.payment.payment_data.payer;

		let line_3 = payer.address.admin_area_2 || "";
		if (payer.address.admin_area_1) line_3 += ", " + payer.address.admin_area_1;
		if (payer.address.postal_code) line_3 += " " + payer.address.postal_code;
		if (payer.address.country_code) line_3 += ", " + payer.address.country_code;

		return {
			name: payer.business_name || payer.name.given_name + " " + payer.name.surname,
			line_1: payer.address.address_line_1,
			line_2: payer.address.address_line_2,
			line_3: [payer.address.admin_area_2, payer.address.admin_area_1, payer.address.postal_code, payer.address.country_code].filter(Boolean).join(", "),
			email: payer.email_address
		};
	}

	if (sale.payment.method == "card" && sale.payment.payment_data?.checkout) {
		const payer = sale.payment.payment_data.checkout.customer_details;

		return {
			name: payer.name,
			line_1: payer.address.line_1,
			line_2: payer.address.line_2,
			line_3: [payer.address.postal_code, payer.address.city, payer.address.state, payer.address.country].filter(Boolean).join(", "),
			email: payer.email
		};
	}
}
function addressToColumn(address: IAddress) {
	const col = [{ text: address.name, style: "lightText" }];

	if (address.line_1) col.push({ text: address.line_1, style: "lightText" });
	if (address.line_2) col.push({ text: address.line_2, style: "lightText" });
	if (address.line_3) col.push({ text: address.line_3, style: "lightText" });

	col.push({ text: address.email, style: "lightText" });

	return col;
}
