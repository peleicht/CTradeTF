"use client";

import { isClient } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { PersonalUserInfo } from "@/types";
import { createContext, useContext, useEffect, useState } from "react";

let last_update = 0;

export interface UserContextProps {
	user?: PersonalUserInfo;
	setUser: (user: PersonalUserInfo) => void;
	removeUser: () => void;
	updateUser: () => Promise<PersonalUserInfo | undefined>;
}

const UserContext = createContext<UserContextProps>(undefined!);
export function UserProvider({ children }: any) {
	const user = getLocalUser();
	const [currentUser, setContextUser] = useState<PersonalUserInfo | undefined>(user);

	useEffect(() => {
		updateUser();
	}, []);

	return (
		<UserContext.Provider
			value={{
				user: currentUser,
				setUser,
				removeUser,
				updateUser
			}}
		>
			{children}
		</UserContext.Provider>
	);

	/**
	 * Sets the user in local storage and, if provided in the provider.
	 */
	function setUser(user: PersonalUserInfo) {
		setContextUser(user);
		localStorage.setItem("user", JSON.stringify(user));
	}
	function removeUser() {
		setContextUser(undefined);
		localStorage.removeItem("user");
	}
	async function updateUser() {
		if (!currentUser) return;

		const now = Date.now();
		if (now - last_update < 7000) return currentUser;

		const update = await makeFetch<PersonalUserInfo>("/api/private/user", { next: { revalidate: 20 } });
		if (!update) return currentUser;

		setUser(update);
		last_update = now;

		return currentUser;
	}
}

export function useUserContext(): UserContextProps {
	const context = useContext(UserContext);

	if (typeof context === "undefined") {
		throw "useUserContext should be used within the UserContext provider!";
	}

	return context;
}

function getLocalUser() {
	if (!isClient()) return;

	const raw = localStorage.getItem("user");
	if (!raw) return;

	try {
		const user = JSON.parse(raw) as PersonalUserInfo;
		if (!user?.steam_id || !Array.isArray(user.bans) || !Array.isArray(user.roles)) {
			localStorage.removeItem("user");
			return;
		}

		return user;
	} catch {
		localStorage.removeItem("user");
	}
}
