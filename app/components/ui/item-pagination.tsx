"use client";

import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

const DEFAULT_MAX_VISIBLE_PAGES = 12;

/**
 * Returns the visible page numbers for pagination.
 * When there are more than maxVisiblePages pages, shows a sliding window centered on the current page.
 */
function getVisiblePages(page: number, max_pages: number, maxVisiblePages = DEFAULT_MAX_VISIBLE_PAGES) {
	if (max_pages <= maxVisiblePages) {
		return Array.from({ length: max_pages }, (_, index) => index + 1);
	}

	const pages_before_current = page - 1;
	const pages_after_current = max_pages - page;

	let pages_before_current_to_show = pages_before_current;
	if (pages_after_current < maxVisiblePages / 2) pages_before_current_to_show = Math.min(pages_before_current, maxVisiblePages - pages_after_current);
	else if (pages_before_current > maxVisiblePages / 2) pages_before_current_to_show = maxVisiblePages / 2;
	const pages_after_current_to_show =
		pages_after_current < maxVisiblePages - pages_before_current_to_show ? pages_after_current : maxVisiblePages - pages_before_current_to_show;

	const start = page - pages_before_current_to_show;
	const end = page + pages_after_current_to_show;

	return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export function ItemPagination({
	page,
	max_pages,
	onChange,
	className,
	loop = true,
	maxVisiblePages = DEFAULT_MAX_VISIBLE_PAGES
}: {
	page: number;
	max_pages: number;
	onChange: (page: number) => void;
	className?: string;
	loop?: boolean;
	maxVisiblePages?: number;
}) {
	const pages = getVisiblePages(page, max_pages, maxVisiblePages);

	return (
		<Pagination className={cn("flex grow justify-center", className)}>
			<PaginationContent>
				<PaginationItem>
					<PaginationPrevious
						href="#"
						onClick={event => {
							event.preventDefault();
							onChange(loop && page <= 1 ? max_pages : Math.max(1, page - 1));
						}}
					/>
				</PaginationItem>
				{pages.map(page_number => (
					<PaginationItem key={page_number}>
						<PaginationLink
							href="#"
							isActive={page_number === page}
							className={cn(page_number === page && "bg-accent text-accent-foreground")}
							onClick={event => {
								event.preventDefault();
								onChange(page_number);
							}}
						>
							{page_number}
						</PaginationLink>
					</PaginationItem>
				))}
				<PaginationItem>
					<PaginationNext
						href="#"
						onClick={event => {
							event.preventDefault();
							onChange(loop && page >= max_pages ? 1 : Math.min(max_pages, page + 1));
						}}
					/>
				</PaginationItem>
			</PaginationContent>
		</Pagination>
	);
}
