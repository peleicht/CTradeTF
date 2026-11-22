import { Card, CardContent } from "@/components/ui/card";

interface ItemTableProp {
	name: string;
	description?: string;
}

export default function ItemTable({ items }: { items: ItemTableProp[] }) {
	return (
		<Card>
			<CardContent>
				<table className="w-full">
					<thead className="bg-muted/50">
						<tr>
							<th className="rounded-tl-md rounded-tr-md px-6 py-3 text-center text-xs font-medium tracking-wider uppercase sm:rounded-tr-none sm:text-left">
								Name {<span className="sm:hidden">\ Description</span>}
							</th>
							<th className="hidden rounded-tr-md py-3 text-xs font-medium tracking-wider uppercase sm:block">Description</th>
						</tr>
					</thead>
					<tbody className="divide-y">
						{items.map(item => (
							<tr key={item.name} className="hover:bg-muted/50">
								<td className="block py-1 text-center text-sm font-medium whitespace-normal sm:table-cell sm:px-6 sm:py-3 sm:text-left">
									<a href={`/item/${item.name}`} className="text-brand hover:underline">
										{item.name}
									</a>
								</td>
								<td className="text-muted-foreground block py-1 text-center text-sm whitespace-normal sm:table-cell sm:py-3 sm:text-left">
									{item.description}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</CardContent>
		</Card>
	);
}
