import { showNotificationError } from ".";

interface FetchListingsParams<T> {
	url: string;
	current_page: number;
	listings_per_page: number;
	filter: (f: T[]) => T[];
	onChangedListings?: (listings: T[]) => void;
	onChangedFilteredListings?: (filtered_listings: T[]) => void;
	onChangedDisplayListings?: (display_listings: T[]) => void;
}

export function fetchListings<T>({
	url,
	current_page,
	listings_per_page,
	filter,
	onChangedListings,
	onChangedFilteredListings,
	onChangedDisplayListings
}: FetchListingsParams<T>) {
	let listings: T[] = [];
	let filtered_listings: T[] = [];
	let display_listings: T[] = [];

	getAllListings();

	return { changeCurrentPage, changeListingsPerPage, addListing, removeListing, updateListing, RefilterListings };

	async function getAllListings() {
		let fetch_page = 0;
		let more_listings = true;
		while (more_listings) {
			let new_listings;
			new_listings = await getListings(fetch_page);
			if (!new_listings) break;

			const new_objs = new_listings.listings;

			listings = listings.concat(new_objs);
			onChangedListings?.(listings);

			const new_filtered_listings = filter(new_objs);
			if (new_filtered_listings.length > 0) {
				filtered_listings = filtered_listings.concat(new_filtered_listings);
				onChangedFilteredListings?.(filtered_listings);
			}

			if (display_listings.length < listings_per_page) setDisplayListings();

			more_listings = new_listings.more;
			fetch_page++;
		}
	}

	function changeCurrentPage(page: number) {
		if (page == current_page) return;

		current_page = page;
		setDisplayListings();
	}
	function changeListingsPerPage(new_listings_per_page: number) {
		if (new_listings_per_page == listings_per_page) return;

		// make sure to show same items as before
		/* const current_middle_listing = (current_page - 1) * listings_per_page + 1;
		current_page = Math.ceil(current_middle_listing / new_listings_per_page); */

		listings_per_page = new_listings_per_page;
		setDisplayListings();
	}
	function updateListing(index: number, new_listing: T, refilter = true) {
		listings[index] = new_listing;
		if (refilter) RefilterListings();
	}
	function addListing(new_listing: T, index: number) {
		listings.splice(index, 0, new_listing);
		RefilterListings();
	}
	function removeListing(index: number) {
		listings.splice(index, 1);
		RefilterListings();
	}
	function RefilterListings() {
		filtered_listings = filter(listings);
		onChangedFilteredListings?.(filtered_listings);
		setDisplayListings();
	}

	function setDisplayListings() {
		const start = (current_page - 1) * listings_per_page;
		const end = start + listings_per_page;

		display_listings = filtered_listings.slice(start, end);
		onChangedDisplayListings?.(display_listings);
	}

	async function getListings(page: number) {
		try {
			let result = await fetch(`${url}?page=${page}`, { next: { revalidate: 600 } });
			if (!result.ok) throw result.statusText;
			return (await result.json()) as {
				listings: T[];
				more: boolean;
			};
		} catch (err) {
			showNotificationError("Failed to get listings.");
		}
	}
}
