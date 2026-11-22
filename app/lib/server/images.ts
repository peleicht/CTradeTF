import Item, { global_info, ItemTraits } from "@/item/server/Item";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import { put } from "@vercel/blob";
import { loadImage, createCanvas } from "canvas";
import { waitFor } from "../shared/util";

export async function makeMergedImageIfNeeded(item: ItemTraits, current_img: string) {
	if (item.unusual && current_img.includes("steam")) {
		const sku = makeImageSKU(item);

		try {
			let item_img = current_img;
			if (!current_img.includes("steam")) {
				await Item.startInitIfNotStarted();
				item_img = global_info.schema!.getItemByDefindex(item.def_index!)!.image_url_large;
			}

			const effect_url = `https://api.backpack.tf/images/440/particles/${item.unusual}_380x380.png`;

			const [item_image, effect_image] = await Promise.all([loadImage(item_img), loadImage(effect_url)]);

			const ctx = createCanvas(512, 512).getContext("2d");
			ctx.drawImage(effect_image, 0, 0, 512, 512);
			ctx.drawImage(item_image, 0, 0, 512, 512);

			const buff = ctx.canvas.toBuffer("image/png", { compressionLevel: 6 });

			const blob = await putWithRetry(sku + ".png", buff);

			if (blob.url != current_img) return blob.url;
		} catch (err) {
			Logs.log("system", "merge_image_error", "Failed to merge images (" + sku + "): " + err, ELogLevel.VERBOSE);
		}
	}

	/**
	 * Puts an image to blob storage with retry logic. put() will sometimes 502, so retry a few times.
	 */
	async function putWithRetry(url: string, buff: Buffer) {
		let i = 0;
		while (true) {
			try {
				return await put(url, buff, { access: "public", allowOverwrite: true });
			} catch (err) {
				if (i >= 3) throw err;
				Logs.log("system", "put_with_retry_error", "Failed to put image (" + url + "): " + err, ELogLevel.VERBOSE);
				await waitFor(1);
				i++;
			}
		}
	}
}

export function makeImageURL(item: ItemTraits, current_img?: string) {
	return item.unusual ? getMergedImageURL(item) : current_img || item.img!;
}
export function getMergedImageURL(item: ItemTraits) {
	if (!item.unusual) throw "Item is not unusual";

	const sku = makeImageSKU(item);
	return `https://${process.env.BLOB_STORAGE_ID}.public.blob.vercel-storage.com/${sku}.png`;
}

function makeImageSKU(item: ItemTraits) {
	let sku = `${item.def_index};${item.unusual}`;
	if (item.texture !== undefined) {
		sku += `;t${item.texture}`;
		if (item.wear) sku += `;w${item.wear}`;
	}
	if (item.festivized) sku += ";festivized";
	return sku;
}
