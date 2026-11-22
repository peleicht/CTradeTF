import { Schema } from "swagger-jsdoc";

export const UserListings: Schema = {
	type: "object",
	properties: {
		listings: {
			type: "array",
			items: {
				$ref: "#/components/schemas/ItemDisplay"
			}
		},
		more: {
			type: "boolean"
		},
		last_group: {
			type: "string"
		}
	},
	required: ["listings", "more"]
};

export const ItemCountByPrice: Schema = {
	type: "object",
	properties: {
		cents: {
			type: "number"
		},
		count: {
			type: "number"
		}
	},
	required: ["cents", "count"]
};

export const ListingSummaryResponse: Schema = {
	type: "array",
	items: {
		$ref: "#/components/schemas/ItemCountByPrice"
	}
};

export const ListingDetailsResponse: Schema = {
	type: "array",
	items: {
		type: "object",
		properties: {
			cents: {
				type: "number"
			},
			item: {
				$ref: "#/components/schemas/ItemTraits"
			}
		},
		required: ["cents", "item"]
	}
};
