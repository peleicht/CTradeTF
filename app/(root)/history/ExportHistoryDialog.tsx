"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { showNotificationError } from "@/lib/client";
import { domain } from "@/lib/shared/util";
import {
	HistoryExportType,
	payout_export_field_labels,
	payout_export_fields,
	purchase_export_field_labels,
	purchase_export_fields,
	sale_export_field_labels,
	sale_export_fields
} from "@/types";
import { DownloadIcon } from "lucide-react";
import { useMemo, useState } from "react";

function toDateInputValue(date: Date) {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function dateInputToStartTimestamp(value: string) {
	const [year, month, day] = value.split("-").map(Number);
	return new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
}
function dateInputToEndTimestamp(value: string) {
	const [year, month, day] = value.split("-").map(Number);
	return new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
}

function getFieldConfig(type: HistoryExportType) {
	if (type === "purchases") {
		return { fields: purchase_export_fields, labels: purchase_export_field_labels };
	}
	if (type === "sales") {
		return { fields: sale_export_fields, labels: sale_export_field_labels };
	}
	return { fields: payout_export_fields, labels: payout_export_field_labels };
}

function titleForType(type: HistoryExportType) {
	if (type === "purchases") return "Export purchases";
	if (type === "sales") return "Export sales";
	return "Export payouts";
}

export default function ExportHistoryDialog({ type }: { type: HistoryExportType }) {
	const { fields: available_fields, labels } = useMemo(() => getFieldConfig(type), [type]);

	const [open, setOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const [from_date, setFromDate] = useState(() => {
		const date = new Date();
		date.setMonth(date.getMonth() - 1);
		return toDateInputValue(date);
	});
	const [to_date, setToDate] = useState(() => toDateInputValue(new Date()));
	const [selected_fields, setSelectedFields] = useState<string[]>(() => [...available_fields]);

	function toggleField(field: string, checked: boolean) {
		setSelectedFields(prev => {
			if (checked) return available_fields.filter(f => prev.includes(f) || f === field);
			return prev.filter(f => f !== field);
		});
	}

	function selectAll(checked: boolean) {
		setSelectedFields(checked ? [...available_fields] : []);
	}

	async function exportCsv() {
		if (!from_date || !to_date) {
			showNotificationError("Select a date range");
			return;
		}
		if (selected_fields.length === 0) {
			showNotificationError("Select at least one field");
			return;
		}

		const from = dateInputToStartTimestamp(from_date);
		const to = dateInputToEndTimestamp(to_date);
		if (from > to) {
			showNotificationError("Start date must be before end date");
			return;
		}

		setLoading(true);
		try {
			const response = await fetch(domain() + "/api/private/history/export", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					type,
					from,
					to,
					fields: selected_fields
				})
			});
			if (!response.ok) throw "Failed to export";

			const blob = await response.blob();
			const url = window.URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `ctrade_${type}_export.csv`;
			a.click();
			window.URL.revokeObjectURL(url);
			setOpen(false);
		} catch {
			showNotificationError("Failed to export history");
		}
		setLoading(false);
	}

	return (
		<>
			<Button variant="outline" size="sm" onClick={() => setOpen(true)}>
				<DownloadIcon data-icon="inline-start" />
				Export
			</Button>

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="sm:max-w-lg">
					<DialogHeader>
						<DialogTitle>{titleForType(type)}</DialogTitle>
						<DialogDescription>Choose a date range and which fields to include in the CSV export.</DialogDescription>
					</DialogHeader>

					<form
						className="flex flex-col gap-5"
						onSubmit={e => {
							e.preventDefault();
							exportCsv();
						}}
					>
						<FieldGroup>
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<Field>
									<FieldLabel htmlFor={`export-from-${type}`}>From</FieldLabel>
									<Input
										id={`export-from-${type}`}
										type="date"
										value={from_date}
										max={to_date || undefined}
										onChange={e => setFromDate(e.target.value)}
										required
									/>
								</Field>
								<Field>
									<FieldLabel htmlFor={`export-to-${type}`}>To</FieldLabel>
									<Input
										id={`export-to-${type}`}
										type="date"
										value={to_date}
										min={from_date || undefined}
										max={toDateInputValue(new Date())}
										onChange={e => setToDate(e.target.value)}
										required
									/>
								</Field>
							</div>

							<FieldSet>
								<FieldLegend>Fields</FieldLegend>
								<Field orientation="horizontal">
									<Checkbox
										id={`export-select-all-${type}`}
										checked={
											selected_fields.length === available_fields.length
												? true
												: selected_fields.length === 0
													? false
													: "indeterminate"
										}
										onCheckedChange={checked => selectAll(checked === true)}
									/>
									<FieldLabel htmlFor={`export-select-all-${type}`} className="font-normal">
										Select all
									</FieldLabel>
								</Field>
								<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
									{available_fields.map(field => (
										<Field key={field} orientation="horizontal">
											<Checkbox
												id={`export-field-${type}-${field}`}
												checked={selected_fields.includes(field)}
												onCheckedChange={checked => toggleField(field, checked === true)}
											/>
											<FieldLabel htmlFor={`export-field-${type}-${field}`} className="font-normal">
												{labels[field as keyof typeof labels]}
											</FieldLabel>
										</Field>
									))}
								</div>
							</FieldSet>
						</FieldGroup>

						<DialogFooter>
							<Button type="button" variant="outline" onClick={() => setOpen(false)}>
								Cancel
							</Button>
							<Button type="submit" disabled={loading || selected_fields.length === 0}>
								{loading ? <Spinner data-icon="inline-start" /> : undefined}
								Download CSV
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
