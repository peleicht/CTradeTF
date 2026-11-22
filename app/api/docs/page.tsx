import ReactSwagger from "@/(root)/components/react-swagger";
import { Metadata } from "next";
import spec from "../../../public/openapi.json";

export const metadata: Metadata = {
	title: "API Docs"
};

export default function ApiPage() {
	return <ReactSwagger spec={spec} />;
}
