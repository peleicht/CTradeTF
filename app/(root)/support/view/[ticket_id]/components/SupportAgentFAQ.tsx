"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { showNotification, showNotificationError } from "@/lib/client";
import { SUPPORT_QUERY_CATEGORIES } from "@/lib/shared/supportQuery";
import { createSupportQuery, deleteSupportQuery, updateSupportQuery } from "../actions";
import ESupportQueryCategory from "@/types/enums/ESupportQueryCategory";
import { ISupportQuery } from "@/types/support";
import {
	CircleDollarSignIcon,
	CopyIcon,
	HelpCircleIcon,
	MoreHorizontalIcon,
	PackageIcon,
	PencilIcon,
	PlusIcon,
	SearchIcon,
	ShoppingBagIcon,
	Trash2Icon,
	UserIcon,
	type LucideIcon
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const CATEGORY_ICONS: Record<ESupportQueryCategory, LucideIcon> = {
	[ESupportQueryCategory.ORDERS]: ShoppingBagIcon,
	[ESupportQueryCategory.ITEMS]: PackageIcon,
	[ESupportQueryCategory.FEES]: CircleDollarSignIcon,
	[ESupportQueryCategory.SUPPORT]: HelpCircleIcon,
	[ESupportQueryCategory.ACCOUNT]: UserIcon,
	[ESupportQueryCategory.OTHER]: MoreHorizontalIcon
};

function sortQueries(queries: ISupportQuery[]) {
	return [...queries].sort((a, b) => a.category.localeCompare(b.category) || a.question.localeCompare(b.question, undefined, { sensitivity: "base" }));
}

export default function SupportAgentFAQ({ initial_queries, onInsertAnswer }: { initial_queries: ISupportQuery[]; onInsertAnswer: (answer: string) => void }) {
	const [queries, setQueries] = useState(initial_queries);
	const [search, setSearch] = useState("");
	const [open_item, setOpenItem] = useState<string | undefined>();
	const [dialog_query, setDialogQuery] = useState<ISupportQuery | null | undefined>(undefined);
	const [delete_query, setDeleteQuery] = useState<ISupportQuery | null>(null);

	const dialog_open = dialog_query !== undefined;

	useEffect(() => {
		setQueries(initial_queries);
	}, [initial_queries]);

	const filtered_categories = useMemo(() => {
		const query = search.trim().toLowerCase();
		const matching = query
			? queries.filter(
					item =>
						item.question.toLowerCase().includes(query) ||
						item.response.toLowerCase().includes(query) ||
						SUPPORT_QUERY_CATEGORIES.find(category => category.id === item.category)
							?.title.toLowerCase()
							.includes(query)
				)
			: queries;

		return SUPPORT_QUERY_CATEGORIES.map(category => ({
			...category,
			items: matching.filter(item => item.category === category.id).sort((a, b) => a.question.localeCompare(b.question, undefined, { sensitivity: "base" }))
		})).filter(category => category.items.length > 0);
	}, [queries, search]);

	function insertAnswer(answer: string) {
		onInsertAnswer(answer);
		showNotification("Answer copied to response");
	}

	return (
		<div className="mt-20 flex flex-col gap-6">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div>
					<h2 className="text-2xl font-semibold">Support Agent FAQ</h2>
					<p className="text-muted-foreground text-sm">Canned replies for support tickets. Expand a question and copy it into your response.</p>
				</div>
				<Button type="button" onClick={() => setDialogQuery(null)}>
					<PlusIcon data-icon="inline-start" />
					Create
				</Button>
			</div>

			<SearchInput
				value={search}
				onValueChange={setSearch}
				placeholder="Search canned replies..."
				isClearable
				aria-label="Search agent FAQ"
				className="border-input bg-card border shadow-sm"
				startContent={<SearchIcon className="text-muted-foreground size-4 shrink-0" />}
			/>

			{filtered_categories.length === 0 ? (
				<Card>
					<CardContent className="text-muted-foreground text-center">
						<p className="text-base font-medium">{queries.length === 0 ? "No canned replies yet" : "No matching replies"}</p>
						<p className="mt-1 text-sm">
							{queries.length === 0 ? "Create a query to start building the support reply library." : "Try a different search term."}
						</p>
					</CardContent>
				</Card>
			) : (
				<Accordion type="single" collapsible value={open_item} onValueChange={setOpenItem} className="gap-8">
					{filtered_categories.map(category => {
						const Icon = CATEGORY_ICONS[category.id];

						return (
							<section key={category.id} id={`agent-faq-${category.id}`} className="scroll-mt-24">
								<div className="mb-4 flex items-start gap-3">
									<div className="bg-accent text-brand flex size-10 shrink-0 items-center justify-center rounded-lg">
										<Icon className="size-5" />
									</div>
									<div>
										<h3 className="text-xl font-semibold">{category.title}</h3>
										<p className="text-muted-foreground text-sm">{category.description}</p>
									</div>
								</div>
								<Card>
									<CardContent>
										{category.items.map(item => (
											<AccordionItem key={item._id} value={item._id} className="px-2">
												<AccordionTrigger className="text-base hover:no-underline">{item.question}</AccordionTrigger>
												<AccordionContent>
													<div className="flex flex-col gap-3">
														<div className="text-muted-foreground text-base leading-relaxed whitespace-pre-wrap">{item.response}</div>
														<div className="flex flex-wrap gap-2">
															<Button type="button" variant="outline" size="sm" onClick={() => insertAnswer(item.response)}>
																<CopyIcon data-icon="inline-start" />
																Copy to response
															</Button>
															<Button type="button" variant="outline" size="sm" onClick={() => setDialogQuery(item)}>
																<PencilIcon data-icon="inline-start" />
																Edit
															</Button>
															<Button type="button" variant="destructive" size="sm" onClick={() => setDeleteQuery(item)}>
																<Trash2Icon data-icon="inline-start" />
																Delete
															</Button>
														</div>
													</div>
												</AccordionContent>
											</AccordionItem>
										))}
									</CardContent>
								</Card>
							</section>
						);
					})}
				</Accordion>
			)}

			<CreateQueryDialog
				open={dialog_open}
				query={dialog_query ?? null}
				onOpenChange={open => {
					if (!open) setDialogQuery(undefined);
				}}
				onSaved={query => {
					setQueries(current => {
						const exists = current.some(item => item._id === query._id);
						return sortQueries(exists ? current.map(item => (item._id === query._id ? query : item)) : [...current, query]);
					});
					setOpenItem(query._id);
				}}
			/>
			<DeleteQueryDialog
				query={delete_query}
				onOpenChange={open => {
					if (!open) setDeleteQuery(null);
				}}
				onDeleted={query_id => {
					setQueries(current => current.filter(item => item._id !== query_id));
					if (open_item === query_id) setOpenItem(undefined);
				}}
			/>
		</div>
	);
}

function CreateQueryDialog({
	open,
	query,
	onOpenChange,
	onSaved
}: {
	open: boolean;
	query: ISupportQuery | null;
	onOpenChange: (open: boolean) => void;
	onSaved: (query: ISupportQuery) => void;
}) {
	const is_edit = !!query;
	const [category, setCategory] = useState<ESupportQueryCategory>(ESupportQueryCategory.OTHER);
	const [question, setQuestion] = useState("");
	const [response, setResponse] = useState("");
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (!open) return;
		setCategory(query?.category ?? ESupportQueryCategory.OTHER);
		setQuestion(query?.question ?? "");
		setResponse(query?.response ?? "");
		setLoading(false);
	}, [open, query]);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>{is_edit ? "Edit support query" : "New support query"}</DialogTitle>
					<DialogDescription>
						{is_edit ? "Update the category, question, or response for this canned reply." : "Create a new canned reply for support tickets."}
					</DialogDescription>
				</DialogHeader>
				<form
					className="flex flex-col gap-4"
					onSubmit={async e => {
						e.preventDefault();
						setLoading(true);
						const saved = is_edit
							? await updateSupportQuery(query._id, category, question, response)
							: await createSupportQuery(category, question, response);
						setLoading(false);
						if (!saved) {
							showNotificationError(is_edit ? "Failed to update query" : "Failed to create query");
							return;
						}
						showNotification(is_edit ? "Query updated" : "Query created");
						onSaved(saved);
						onOpenChange(false);
					}}
				>
					<FieldGroup>
						<Field>
							<FieldLabel htmlFor="support-query-category">Category</FieldLabel>
							<Select
								value={category}
								onValueChange={value => {
									if (value) setCategory(value as ESupportQueryCategory);
								}}
							>
								<SelectTrigger id="support-query-category" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										{SUPPORT_QUERY_CATEGORIES.map(entry => (
											<SelectItem key={entry.id} value={entry.id}>
												{entry.title}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						</Field>
						<Field>
							<FieldLabel htmlFor="support-query-question">Question</FieldLabel>
							<Input
								id="support-query-question"
								value={question}
								onChange={e => setQuestion(e.target.value)}
								placeholder="How to withdraw items"
								required
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor="support-query-response">Response</FieldLabel>
							<Textarea
								id="support-query-response"
								value={response}
								onChange={e => setResponse(e.target.value)}
								placeholder="Reply text to copy into the ticket..."
								className="min-h-32"
								required
							/>
						</Field>
					</FieldGroup>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button type="submit" disabled={loading || !question.trim() || !response.trim()}>
							{loading ? <Spinner data-icon="inline-start" /> : undefined}
							{is_edit ? "Save" : "Create"}
						</Button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}

function DeleteQueryDialog({
	query,
	onOpenChange,
	onDeleted
}: {
	query: ISupportQuery | null;
	onOpenChange: (open: boolean) => void;
	onDeleted: (query_id: string) => void;
}) {
	const [loading, setLoading] = useState(false);

	return (
		<Dialog open={!!query} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Delete query</DialogTitle>
					<DialogDescription>Delete &quot;{query?.question}&quot;? This cannot be undone.</DialogDescription>
				</DialogHeader>
				<div className="flex justify-end gap-2">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button
						type="button"
						variant="destructive"
						disabled={loading}
						onClick={async () => {
							if (!query) return;
							setLoading(true);
							const deleted = await deleteSupportQuery(query._id);
							setLoading(false);
							if (!deleted) {
								showNotificationError("Failed to delete query");
								return;
							}
							showNotification("Query deleted");
							onDeleted(query._id);
							onOpenChange(false);
						}}
					>
						{loading ? <Spinner data-icon="inline-start" /> : undefined}
						Delete
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
