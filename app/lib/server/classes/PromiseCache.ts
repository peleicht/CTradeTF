export default class PromiseCache<T> {
	private cache: Map<string, Promise<T> | T>;

	constructor() {
		this.cache = new Map();
	}

	public get(key: string): Promise<T> | T | undefined {
		return this.cache.get(key);
	}

	public async set(key: string, value: Promise<T> | T) {
		this.cache.set(key, value);
		const resolved = await value;
		return resolved;
	}

	public values() {
		return this.cache.values();
	}
}
