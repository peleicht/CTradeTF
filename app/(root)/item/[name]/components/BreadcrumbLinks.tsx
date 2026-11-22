"use client";

import { useUserContext } from "@/(root)/components/Providers";
import TextLink from "@/(root)/components/TextLink";
import { prettyType } from "@/item/client";
import { useEffect, useState } from "react";

export default function BreadCrumbLinks(props: { type?: string; name: string }) {
	const { user } = useUserContext();

	const [home_link, setHomeLink] = useState("/items");
	const [type_link, setTypeLink] = useState("/items/" + props.type);

	useEffect(() => {
		if (user) {
			setHomeLink("/search");
			setTypeLink("/search?types=" + props.type);
		}
	}, []);

	return (
		<div className="flex flex-row flex-wrap gap-2">
			<TextLink href={home_link}>All Items</TextLink>
			{props.type && (
				<div className="flex flex-row gap-2">
					<p>&gt;</p>
					<TextLink href={type_link}>{prettyType(props.type)}s</TextLink>
				</div>
			)}
			<div className="flex flex-row gap-2">
				<p>&gt;</p>
				<p>{props.name}</p>
			</div>
		</div>
	);
}
