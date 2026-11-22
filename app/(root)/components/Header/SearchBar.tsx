"use client";

import { ItemTextSearchResponse } from "@/types";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { BiSearch } from "react-icons/bi";
import ItemImage from "../ItemCard/ItemImage";
import { formatCentsToDollar } from "@/lib/shared/util";
import { BsArrowRight } from "react-icons/bs";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { makeFetch } from "@/lib/client/requests";

export default function SearchBar() {
	const [input_active, setInputActive] = useState(false);
	const [search_active, setSearchActive] = useState(false);
	const [list_active, setListActive] = useState(true);
	const [query, setQuery] = useState("");
	const [results, setResults] = useState([] as ItemTextSearchResponse[]);
	const [search_timeout, setSearchTimeout] = useState<NodeJS.Timeout | undefined>(undefined);
	const search_backoff_length = 500;

	const pathname = usePathname();
	const router = useRouter();

	useEffect(() => {
		setListActive(false);
	}, [pathname]);

	return (
		<div className="relative w-full min-w-0">
			<SearchInput
				placeholder="Search"
				autoComplete="off"
				value={query}
				className="bg-primary-100 hover:bg-primary-50 focus-within:bg-primary-50 placeholder:text-primary/90 h-10 px-2"
				startContent={<BiSearch className="text-primary shrink-0" />}
				endContent={search_active ? <Spinner size="sm" className="text-primary shrink-0" /> : undefined}
				isClearable={!search_active && query.length > 0}
				onValueChange={value => {
					backoffSearch(value);
					setQuery(value);
				}}
				onClear={() => setResults([])}
				onFocus={() => setInputActive(true)}
				onBlur={() => {
					setTimeout(() => {
						if (!list_active) setInputActive(false);
					}, 200);
				}}
				onKeyDown={e => {
					if (e.key === "Enter" && results.length > 0 && resultsVisible()) router.push(`/item/${results[0].full_name}`);
				}}
			/>
			{resultsVisible() ? (
				<div
					className="flex w-full min-w-fit flex-col gap-1"
					onFocus={() => setListActive(true)}
					onBlur={() => setListActive(false)}
					onMouseDown={e => {
						if (e.button === 1) e.preventDefault();
					}}
				>
					<ul
						className="bg-popover ring-foreground/10 xs:absolute xs:min-w-fit fixed right-0 left-0 z-10 mt-2 max-h-96 overflow-y-auto rounded-lg p-1 shadow-md ring-1"
						aria-label="Search results"
					>
						{results.length === 0 ? (
							<li className="text-brand w-full px-3 py-2 text-center">No Results</li>
						) : (
							results.map(item => (
								<li key={item.sku}>
									<Link
										href={`/item/${item.full_name}`}
										className="bg-popover text-brand md:hover:bg-primary md:hover:text-primary-foreground md:focus:bg-primary md:focus:text-primary-foreground flex flex-row rounded-md px-2 py-2 transition-colors duration-300"
										onMouseDown={e => {
											if (e.button === 0) router.push(`/item/${item.full_name}`);
										}}
									>
										<ItemImage src={item.img} size={40} className="w-10 rounded-md" />
										<div className="ml-2">
											<p>{item.full_name}</p>
											{item.lowest_price ? (
												<Badge variant="secondary" className="mt-1">
													{formatCentsToDollar(item.lowest_price)}
												</Badge>
											) : undefined}
										</div>
									</Link>
								</li>
							))
						)}
						<li>
							<Link
								href={`/search?query=${query}`}
								className={cn(
									"text-brand md:hover:bg-primary md:hover:text-primary-foreground md:focus:bg-primary md:focus:text-primary-foreground flex w-full flex-row items-center justify-center gap-1 rounded-md px-2 py-2 text-center transition-colors duration-300"
								)}
							>
								More <BsArrowRight />
							</Link>
						</li>
					</ul>
				</div>
			) : undefined}
		</div>
	);

	function backoffSearch(query: string) {
		if (search_timeout) {
			clearTimeout(search_timeout);
			if (query.length > 2) setSearchActive(false);
		}
		if (query.length < 3) return setResults([]);

		setSearchActive(true);
		setSearchTimeout(
			setTimeout(async () => {
				const results = await makeFetch<ItemTextSearchResponse[]>(`/api/private/item/search?query=${query}`);
				setSearchActive(false);
				setResults(results || []);
			}, search_backoff_length)
		);
	}
	function resultsVisible() {
		if (query.length < 3) return false;
		if (search_active && results.length == 0) return false;

		return input_active || list_active;
	}
}
