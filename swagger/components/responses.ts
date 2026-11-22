import { Response } from "swagger-jsdoc";

export const EmptySuccess: Response = {
	description: "Success.",
	content: {
		"application/json": {
			example: null,
		},
	},
};
export const BadRequest: Response = {
	description: "Bad request. The request payload is invalid.",
	content: {
		"application/json": {
			example: {
				error: "Validation error.",
			},
		},
	},
};
export const InternalServerError: Response = {
	description: "Internal server error. Something went wrong on the server side.",
	content: {
		"application/json": {
			example: {
				error: "Internal Server Error",
			},
		},
	},
};
