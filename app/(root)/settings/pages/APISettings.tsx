"use client";

import { useUserContext } from "@/(root)/components/Providers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { showNotificationError } from "@/lib/client";
import { CopyIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { deleteApiKey, generateApiKey } from "../actions";

export default function APISettings() {
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-xl font-semibold">API</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="flex flex-col gap-2">
					<p>
						An API, or Application Programming Interface, allows different software applications to communicate with each other. If you're not familiar with
						APIs, it's best to ignore this section.
					</p>
					<p>
						You can use the API to access site functionality programmatically. This can be useful if you want to integrate your data with other software, or
						if you want to automate some tasks.
					</p>
					<div className="mt-4 flex flex-row flex-wrap items-center gap-2 md:flex-nowrap">
						<p className="w-full">Visit the docs: </p>
						<div className="w-full">
							<Button asChild className="w-full">
								<Link href="/api/docs" target="_blank">
									API Documentation
								</Link>
							</Button>
						</div>
					</div>
				</div>

				<p className="mt-6 text-lg font-semibold">API Key</p>
				<p className="mt-1 mb-3">
					The API can be used to control your account. <span className="underline">Never</span> share your API key with anyone!
				</p>
				<ApiKeySettings />
			</CardContent>
		</Card>
	);
}

function ApiKeySettings() {
	const { user, setUser } = useUserContext();

	const [prefix, setPrefix] = useState<string | undefined>(user?.api_key_prefix);
	const [key, setKey] = useState<string | undefined>(undefined);
	const [generating, setGenerating] = useState(false);
	const [generate_open, setGenerateOpen] = useState(false);
	const [delete_open, setDeleteOpen] = useState(false);
	const [new_key_open, setNewKeyOpen] = useState(false);

	if (prefix) {
		return (
			<div>
				<div className="flex flex-row flex-wrap items-center gap-2 md:flex-nowrap">
					<p className="w-full">You already have an API Key: </p>
					<div className="w-full">
						<code className="bg-muted rounded-md px-3 py-2 font-mono text-lg font-semibold">{prefix + "..."}</code>
					</div>
				</div>

				<div className="mt-4 flex flex-row flex-wrap gap-2 md:flex-nowrap">
					<Button className="w-full md:flex-1" onClick={() => setGenerateOpen(true)}>
						New Key
					</Button>
					<Button className="w-full md:flex-1" variant="destructive" onClick={() => setDeleteOpen(true)}>
						Delete Key
					</Button>
				</div>

				<GenerateKeyModal open={generate_open} onOpenChange={setGenerateOpen} />
				<NewKeyModal open={new_key_open} onOpenChange={setNewKeyOpen} />
				<DeleteKeyModal open={delete_open} onOpenChange={setDeleteOpen} />
			</div>
		);
	}

	return (
		<div>
			<p className="mb-1">You can generate an API key here:</p>
			<Button className="mt-2 w-full" onClick={() => setGenerateOpen(true)}>
				Generate
			</Button>

			<GenerateKeyModal open={generate_open} onOpenChange={setGenerateOpen} />
			<NewKeyModal open={new_key_open} onOpenChange={setNewKeyOpen} />
		</div>
	);

	function GenerateKeyModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
		return (
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent className="sm:max-w-2xl" showCloseButton={false}>
					<DialogHeader className="text-center">
						<DialogTitle>Generate new API Key</DialogTitle>
						<DialogDescription asChild>
							<div className="mt-1 flex flex-col gap-2">
								<p>Generate a new API key to use with the API.</p>
								<p>
									{prefix == undefined
										? "The fee on your sales will increase by 1% while the key is active. You can deactivate this key at any time."
										: "You will no longer be able to use your previous key."}
								</p>
							</div>
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-row justify-end gap-2">
						<Button variant="destructive" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button disabled={generating} onClick={() => makeApiKey(() => onOpenChange(false))}>
							{generating ? <Spinner data-icon="inline-start" /> : undefined}
							Continue
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		);
	}

	function NewKeyModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
		return (
			<Dialog
				open={open}
				onOpenChange={nextOpen => {
					onOpenChange(nextOpen);
					if (!nextOpen) setKey(undefined);
				}}
			>
				<DialogContent className="sm:max-w-2xl" showCloseButton={false}>
					<DialogHeader className="text-center">
						<DialogTitle>Your new API Key</DialogTitle>
						<DialogDescription asChild>
							<div className="mt-1 flex flex-col items-center gap-2">
								<p>You have generated a new API Key. Save it well, you will not be able to view it again.</p>
								<div className="flex w-full flex-row flex-wrap items-center justify-between gap-2 font-semibold">
									<div className="size-9" />
									<code className="bg-muted rounded-md px-3 py-2 font-mono text-sm">{key}</code>
									<Button variant="outline" size="icon-lg" onClick={() => navigator.clipboard.writeText(key!)}>
										<CopyIcon />
									</Button>
								</div>
								<p className="mt-1">Do not share this key with anyone.</p>
							</div>
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-row justify-end gap-2">
						<Button className="ml-auto" onClick={() => onOpenChange(false)}>
							Close
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		);
	}

	function DeleteKeyModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
		const [delete_loading, setDeleteLoading] = useState(false);

		return (
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent className="sm:max-w-2xl" showCloseButton={false}>
					<DialogHeader className="text-center">
						<DialogTitle>Delete API Key</DialogTitle>
						<DialogDescription asChild>
							<div className="mt-1 flex flex-col gap-2">
								<p>Are you sure you want to delete your API key?</p>
								<p>The fee on your sales will decrease by 1%. You can generate a new API key at any time.</p>
							</div>
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-row justify-end gap-2">
						<Button variant="destructive" disabled={delete_loading} onClick={() => deleteKey(() => onOpenChange(false))}>
							{delete_loading ? <Spinner data-icon="inline-start" /> : undefined}
							Continue
						</Button>
						<Button variant="outline" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		);

		async function deleteKey(onClose: () => void) {
			setDeleteLoading(true);
			try {
				await deleteApiKey();
				setKey(undefined);
				setPrefix(undefined);
				if (user) setUser({ ...user, api_key_prefix: undefined });
			} catch {
				showNotificationError("Failed to delete API key");
			}
			setDeleteLoading(false);
			onClose();
		}
	}

	async function makeApiKey(onClose: () => void) {
		setGenerating(true);
		try {
			const new_key = await generateApiKey();

			const new_key_prefix = new_key.substring(0, 5);
			setKey(new_key);
			setPrefix(new_key_prefix);
			if (user) setUser({ ...user, api_key_prefix: new_key_prefix });

			setNewKeyOpen(true);
		} catch {
			showNotificationError("Failed to generate API key");
		}
		setGenerating(false);
		onClose();
	}
}
