import mongoose from "mongoose";
declare global {
	var mongoose: any; // This must be a `var` and not a `let / const`
}

mongoose.set("updatePipeline", true);

const opts: mongoose.ConnectOptions = {
	appName: "ctrade.tf",
	dbName: "CTrade",
	retryWrites: true,
	maxIdleTimeMS: 10000,
	socketTimeoutMS: 30000,
	serverSelectionTimeoutMS: 30000,
	family: 4,
	writeConcern: {
		w: "majority",
		wtimeout: 1000
	}
};
if (process.env.NODE_ENV === "production") {
	opts.autoIndex = false;
	opts.autoCreate = false;
}

let cached = global.mongoose;

if (!cached) cached = global.mongoose = { conn: null, promise: null };

async function dbConnect() {
	if (cached.conn) return cached.conn;

	if (!cached.promise) cached.promise = mongoose.connect(process.env.DB_CONNECTION_STRING, opts);

	try {
		cached.conn = await cached.promise;
	} catch (e) {
		console.warn("MongoDB connection error (before retry): ", e);

		// lets retry once
		try {
			cached.promise = mongoose.connect(process.env.DB_CONNECTION_STRING, opts);
			cached.conn = await cached.promise;
		} catch (retryError) {
			console.error("MongoDB retry connection attempt failed: ", retryError);
			cached.conn = null;
			cached.promise = null;
			throw retryError;
		}
	}

	return cached.conn;
}
dbConnect();

export default dbConnect;
