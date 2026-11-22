import { prettyType } from "@/item/client";
import EGrades from "@/item/shared/enums/EGrades";
import { ItemTraits } from "@/item/shared/types";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";

const GEMINI_MODEL = "gemini-3.8-flash";

export async function makeUserReferralCode(name: string): Promise<string | undefined> {
	return await geminiResponse(
		`You are running a referral program for a digital Team Fortress 2 items store. You generate a referral code for a user. 

The code will be 6 to 12 characters long (shorter is better). Generate a code based on the user's name. Try only to include the user's main part of the name, and ignore special emojis, characters and ads. 
If the username is inappropriate, generate a code of random characters. 
Return the code in plain-text, NOTHING ELSE.`,
		name,
		undefined,
		10
	);
}

const item_description_objective_wording = "Be informative and objective in your wording.";
const item_description_amusing_instructions = "Be amusing but informative and objective in your wording.";

export async function getItemDescription(name: string, item: ItemTraits, img: string, classes?: string[]): Promise<string | undefined> {
	if (!img || (item.texture !== undefined && img.includes("/440/icons/"))) return; // don't generate descriptions for textures with stock images

	const type = (item.grade ? EGrades[item.grade] + " " : "") + prettyType(item.type);
	let class_text = "";
	if (!classes?.length) {
		if (item.type == "misc") class_text = "All-Class";
	} else {
		class_text = classes.join(", ");
	}

	let input = [name, type, class_text].join("\n");
	if (item.type == "misc" && item.killstreak) input += "\nDo not mention the killstreak appearance."; // most miscs dont have a special appearance
	if (item.craftable === false) input += "\nDo not mention the 'Non-Craftable' attribute.";

	let item_description_instructions = item_description_objective_wording;
	if (["weapon", "misc", "action"].includes(item.type!) && Math.random() < 0.3) item_description_instructions = item_description_amusing_instructions;

	const result = await geminiResponse(
		`You are running a ecommerce store for digital Team Fortress 2 items. You write a description for the item provided by the user.
The description is short (~3 sentences). Focus on appearance and visual details. ${item_description_instructions}
Do not mention any item restrictions. Add paragraphs where appropriate.`,
		input,
		img
	);

	return result?.replace(/\n\n/g, "\n");
}

async function geminiResponse(system_instruction: string, input: string, image_url?: string, max_output_tokens?: number) {
	try {
		const parts: any[] = [{ type: "text", text: input }];
		if (image_url) {
			const imageBase64 = await getImageBase64(image_url);
			parts.push({ type: "image", mime_type: "image/webp", data: imageBase64 });
		}

		const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/interactions`, {
			method: "POST",
			headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
			body: JSON.stringify({
				model: GEMINI_MODEL,
				system_instruction,
				input: parts,
				generation_config: max_output_tokens ? { max_output_tokens, thinking_level: "low" } : undefined
			})
		});
		if (!response.ok) {
			const data = await response.text();
			throw response.statusText + ": " + data;
		}

		const data: GeminiGenerateContentResponse = await response.json();

		return extractGeminiText(data);
	} catch (err) {
		Logs.log("system", "gemini_request_fail", `${input} - ${image_url ? `image: ${image_url}` : ""}\n${err}`, ELogLevel.WARN);
	}
}

async function getImageBase64(img_url: string) {
	const imageResponse = await fetch(img_url);
	if (!imageResponse.ok) throw new Error(`Failed to fetch image: ${imageResponse.status} (${img_url})`);

	const arrayBuffer = await imageResponse.arrayBuffer();
	return Buffer.from(arrayBuffer).toString("base64");
}

function extractGeminiText(data: GeminiGenerateContentResponse): string | undefined {
	const output = data.steps?.find(s => s.type === "model_output");
	return output?.content
		?.map(c => c.text)
		.filter(Boolean)
		.join("");
}

interface GeminiGenerateContentResponse {
	id: string;
	status: string;
	usage: Usage;
	created: string;
	updated: string;
	service_tier: string;
	steps: Step[];
	object: string;
	model: string;
}

interface Step {
	signature?: string;
	type: string;
	content?: Content[];
}

interface Content {
	text: string;
	type: string;
}

interface Usage {
	total_tokens: number;
	total_input_tokens: number;
	input_tokens_by_modality: Inputtokensbymodality[];
	total_cached_tokens: number;
	total_output_tokens: number;
	total_tool_use_tokens: number;
	total_thought_tokens: number;
	raw_prompt_token: number;
}

interface Inputtokensbymodality {
	modality: string;
	tokens: number;
}
