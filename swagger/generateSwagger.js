const fs = require("fs");
const { createSwaggerSpec } = require("next-swagger-doc");
const { responses, schemas } = require("./components/index.js");

if (process.env.NODE_ENV != "production") {
	require("dotenv").config({
		path: ".env",
		quiet: true
	});
}

const spec = createSwaggerSpec({
	apiFolder: "app/api",
	definition: {
		openapi: "3.1.0",
		info: {
			title: "CTrade API Documentation",
			description: `Requires an API key to access the endpoints, which can be obtained from the settings. Send the key in the Authorization header as \`Bearer \${KEY}\`.
			\nThe openapi.json file can be found at ${domain()}/openapi.json.
			\nRate limit is 30 requests per minute. All prices are in cents.`,
			version: "1.0.0"
		},
		components: {
			securitySchemes: {
				ApiKeyAuth: {
					type: "apiKey",
					in: "header",
					name: "Authorization"
				}
			},
			responses,
			schemas
		},
		security: [
			{
				ApiKeyAuth: []
			}
		],
		servers: [
			{
				url: domain() + "/api",
				description: "Server"
			}
		]
	}
});

fs.writeFileSync(process.cwd() + "/public/openapi.json", JSON.stringify(spec, null, 2));

function domain() {
	const protocol = process.env.NEXT_PUBLIC_USE_HTTPS == "1" ? "https" : "http";
	return protocol + "://" + process.env.NEXT_PUBLIC_DOMAIN;
}
