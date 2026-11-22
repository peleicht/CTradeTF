/** @type {import('next').NextConfig} */
const nextConfig = {
	// schema.json and related files are read via dynamic fs paths in importJSON()
	outputFileTracingIncludes: {
		"/*": ["./app/item/server/data/**/*"],
		"/api/private/history/receipt": ["./app/resources/fonts/**/*", "./public/logo.svg"],
		"/api/private/history/payout_report": ["./app/resources/fonts/**/*", "./public/logo.svg"]
	},
	turbopack: {
		root: __dirname
	},
	images: {
		minimumCacheTTL: 3153600000, // 100 years — item images are immutable
		qualities: [25, 50, 75, 100],
		remotePatterns: [
			{
				protocol: "https",
				hostname: "steamcommunity-a.akamaihd.net"
			},
			{
				protocol: "https",
				hostname: "steamcdn-a.akamaihd.net" // maybe not needed
			},
			{
				protocol: "https",
				hostname: "community.cloudflare.steamstatic.com"
			},
			{
				protocol: "https",
				hostname: "avatars.steamstatic.com"
			},
			{
				protocol: "https",
				hostname: "community.akamai.steamstatic.com"
			},
			{
				protocol: "http",
				hostname: "media.steampowered.com"
			},
			{
				protocol: "https",
				hostname: "backpack.tf"
			},
			{
				protocol: "https",
				hostname: "usvlan2i9zthi586.public.blob.vercel-storage.com"
			}
		]
	},
	experimental: {
		// instrumentationHook: true,
		serverActions: {
			bodySizeLimit: "2mb"
		}
	},
	logging: {
		fetches: {
			fullUrl: process.env.NODE_ENV == "development"
		}
	}
};

module.exports = nextConfig;
