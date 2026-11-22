import { MetadataRoute } from "next";
import { domain } from "./lib/shared/util";

export default function robots(): MetadataRoute.Robots {
	if (domain().startsWith("preview")) {
		return {
			rules: {
				userAgent: "*",
				disallow: "/"
			}
		};
	}

	return {
		rules: {
			userAgent: "*",
			allow: ["/", "/api/docs"],
			disallow: ["/api", "/support", "/_vercel", "/items*"]
		},
		sitemap: domain() + "/sitemap.xml"
	};
}
