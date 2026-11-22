"use client";

import { useEffect, useRef } from "react";
import "swagger-ui-dist/swagger-ui.css";

type Props = {
	spec: Record<string, unknown>;
};

export default function ReactSwagger({ spec }: Props) {
	const containerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		let ui: { destroy?: () => void } | undefined;

		void import("swagger-ui-dist").then(({ SwaggerUIBundle }) => {
			if (!containerRef.current) return;

			ui = SwaggerUIBundle({
				spec,
				domNode: containerRef.current,
				deepLinking: true,
				presets: [SwaggerUIBundle.presets.apis]
			});
		});

		return () => ui?.destroy?.();
	}, [spec]);

	return <div ref={containerRef} />;
}
