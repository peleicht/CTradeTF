"use client";

import TextInput from "@/(root)/components/TextInput";
import { showNotification, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useEffect, useState } from "react";
import { GiMineExplosion } from "react-icons/gi";
import { doPayouts, regetLowestPrice, startMaintenance, stopBots, syncBotItems, testNotification, updateConfig, updateEstimate, updateItemDefinitions } from "../actions";
import { IConfig } from "@/types";

export default function BottomOverview() {
	const [configs, setConfigs] = useState<IConfig[]>([]);

	useEffect(() => {
		updateConfigs();
	}, []);

	return (
		<div className="flex flex-row flex-wrap justify-between gap-4 lg:flex-nowrap">
			<Card className="w-full lg:w-1/2">
				<CardHeader>Config</CardHeader>
				<CardContent>
					<div className="flex flex-col gap-2">
						{configs.map(config => (
							<Config key={config.name} config={config} />
						))}
						<EstimateUpdate />
						<LowestPriceUpdate />
					</div>
				</CardContent>
			</Card>

			{/* site actions */}
			<Card className="mb-auto w-full md:max-w-80">
				<CardHeader>Site Actions</CardHeader>
				<CardContent>
					<SiteActions />
				</CardContent>
			</Card>
		</div>
	);

	function Config({ config }: { config: IConfig }) {
		const [new_value, setNewValue] = useState(String(config.value));
		const [update_loading, setUpdateLoading] = useState(false);

		return (
			<div className="flex flex-row flex-wrap items-center justify-between gap-x-4 sm:flex-nowrap">
				<p>{config.name}</p>
				<div className="flex flex-row items-center gap-2">
					<TextInput size="md" value={new_value} onValueChange={setNewValue} />
					<Button disabled={config.value == new_value || !new_value || update_loading} onClick={updateValue}>
						{update_loading ? <Spinner /> : "Save"}
					</Button>
				</div>
			</div>
		);

		async function updateValue() {
			setUpdateLoading(true);

			try {
				const success = await updateConfig(config.name, new_value);
				if (success) {
					setConfigs(configs.map(c => (c.name == config.name ? { ...c, value: new_value } : c)));
					showNotification("Config updated");
				} else {
					showNotificationError("Failed to update config");
				}
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			setUpdateLoading(false);
		}
	}
	function EstimateUpdate() {
		const [item_name, setItemName] = useState("");
		const [new_value, setNewValue] = useState("");
		const [update_loading, setUpdateLoading] = useState(false);

		return (
			<div className="flex flex-row flex-wrap items-center justify-between gap-x-2 sm:flex-nowrap md:flex-nowrap">
				<p>Update estimate</p>
				<div className="flex flex-row flex-wrap items-center gap-2">
					<TextInput placeholder="Item name" size="md" className="" value={item_name} onValueChange={setItemName} />
					<TextInput placeholder="New estimate" size="md" value={new_value} onValueChange={setNewValue} />
					<Button disabled={!item_name || !new_value || update_loading} onClick={sendUpdateEstimate}>
						{update_loading ? <Spinner /> : "Save"}
					</Button>
				</div>
			</div>
		);

		async function sendUpdateEstimate() {
			setUpdateLoading(true);

			try {
				const success = await updateEstimate(item_name, new_value);
				if (success) showNotification("Estimate updated");
				else showNotificationError("Failed to update estimate");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			setUpdateLoading(false);
		}
	}
	function LowestPriceUpdate() {
		const [item_name, setItemName] = useState("");
		const [update_loading, setUpdateLoading] = useState(false);

		return (
			<div className="flex flex-row flex-wrap items-center justify-between gap-x-2 sm:flex-nowrap">
				<p>Update lowest price</p>
				<div className="flex flex-row items-center gap-2">
					<TextInput placeholder="Item name" size="md" value={item_name} onValueChange={setItemName} />
					<Button disabled={!item_name || update_loading} onClick={sendUpdateEstimate}>
						{update_loading ? <Spinner /> : "Update"}
					</Button>
				</div>
			</div>
		);

		async function sendUpdateEstimate() {
			setUpdateLoading(true);

			try {
				const success = await regetLowestPrice(item_name);
				if (success) showNotification("Updated");
				else showNotificationError("Failed to update");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			setUpdateLoading(false);
		}
	}

	function SiteActions() {
		const [item_definitions_loading, setItemDefinitionsLoading] = useState(false);
		const [payouts_loading, setPayoutsLoading] = useState(false);

		const [bot_id, setBotID] = useState("");
		const [bot_sync_loading, setBotSyncLoading] = useState(false);

		const [stop_bots_loading, setStopBotsLoading] = useState(false);
		const [maintenance_is_starting, setMaintenanceIsStarting] = useState(false);

		const [isOpen, setIsOpen] = useState(false);
		const [stopBotsOpen, setStopBotsOpen] = useState(false);

		return (
			<div className="flex flex-col gap-2">
				<Button onClick={() => testNotification()}>Send Test Notification</Button>

				<Button disabled={item_definitions_loading} onClick={doUpdateItemDefinitions}>
					{item_definitions_loading ? <Spinner /> : "Update Item Definitions"}
				</Button>

				<Button disabled={payouts_loading} onClick={makePayouts}>
					{payouts_loading ? <Spinner /> : "Make Payouts now"}
				</Button>

				<div className="flex w-full flex-row items-center gap-2">
					<Button className="w-4/5" disabled={bot_sync_loading || bot_id == ""} onClick={doSyncBotItems}>
						{bot_sync_loading ? <Spinner /> : "Sync Items of Bot"}
					</Button>
					<Input
						type="number"
						value={bot_id}
						onChange={e => {
							setBotID(e.target.value);
						}}
					/>
				</div>

				{/* This updates the lowest price (in overview item) of all lost items, uncomment if ever needed again */}
				{/* <Button onClick={() => syncLostItemPrices()}>
					Sync lost item prices
				</Button> */}

				<Button disabled={stop_bots_loading} onClick={() => setStopBotsOpen(true)}>
					{stop_bots_loading ? <Spinner /> : "Stop all bots"}
				</Button>
				<Dialog open={stopBotsOpen} onOpenChange={setStopBotsOpen}>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>Stop all bots</DialogTitle>
						</DialogHeader>
						<p>This will stop all running bots. Are you sure?</p>
						<DialogFooter>
							<Button variant="outline" onClick={() => setStopBotsOpen(false)}>
								Cancel
							</Button>
							<Button
								variant="destructive"
								onClick={() => {
									setStopBotsOpen(false);
									doStopBots();
								}}
							>
								Stop all bots
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>

				<Button disabled={maintenance_is_starting} onClick={() => setIsOpen(true)}>
					{maintenance_is_starting ? <Spinner /> : "Start Maintenance"}
					<GiMineExplosion className="text-2xl" />
				</Button>
				<Dialog open={isOpen} onOpenChange={setIsOpen}>
					<DialogContent className="sm:max-w-4xl">
						<DialogHeader>
							<DialogTitle>Start Maintenance</DialogTitle>
						</DialogHeader>
						<div className="flex flex-col gap-2">
							<p>This will shut the entire site down (including this dashboard), replacing it with a maintenance page.</p>
							<p>Takes 2-3 minutes to activate.</p>
						</div>
						<DialogFooter>
							<Button variant="outline" onClick={() => setIsOpen(false)}>
								Cancel
							</Button>
							<Button
								variant="destructive"
								onClick={() => {
									setIsOpen(false);
									initMaintenance();
								}}
							>
								Do it
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>
		);

		async function doUpdateItemDefinitions() {
			setItemDefinitionsLoading(true);

			try {
				const success = await updateItemDefinitions();
				if (success) showNotification("Item definitions update done (check log for errors)");
				else showNotificationError("Update failed");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			setItemDefinitionsLoading(false);
		}
		async function makePayouts() {
			setPayoutsLoading(true);

			try {
				const success = await doPayouts();
				if (success) showNotification("Payouts made");
				else showNotificationError("Failed to make payouts");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			setPayoutsLoading(false);
		}

		async function doSyncBotItems() {
			const num = Number(bot_id);
			if (isNaN(num) || num < 0) {
				showNotificationError("Invalid bot ID");
				return;
			}

			setBotSyncLoading(true);

			try {
				const success = await syncBotItems(Number(bot_id));
				if (success) {
					showNotification("Bot items synced");
					setBotID("");
				} else showNotificationError("Failed to sync bot items");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			setBotSyncLoading(false);
		}

		async function doStopBots() {
			setStopBotsLoading(true);

			try {
				const success = await stopBots();
				if (success) showNotification("Bots stopped");
				else showNotificationError("Failed to stop bots");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			setStopBotsLoading(false);
		}

		async function initMaintenance() {
			if (maintenance_is_starting) return;

			setMaintenanceIsStarting(true);

			try {
				const started = await startMaintenance();
				if (started) showNotification("Maintenance started. Redeploy may take a few minutes.");
				else {
					setMaintenanceIsStarting(false);
					showNotificationError("Failed to start maintenance");
				}
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
				setMaintenanceIsStarting(false);
			}
		}
	}

	async function updateConfigs() {
		const configs = await getConfigs();
		setConfigs(configs || []);
	}
}

async function getConfigs() {
	return await makeFetch<IConfig[]>("/api/private/mods/config");
}
