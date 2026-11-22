import { cn } from "@/lib/utils";
import { Loader2Icon } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";

const spinnerVariants = cva("animate-spin", {
	variants: {
		size: {
			sm: "size-4",
			default: "size-6",
			lg: "size-8"
		}
	},
	defaultVariants: {
		size: "default"
	}
});

function Spinner({ className, size, ...props }: React.ComponentProps<"svg"> & VariantProps<typeof spinnerVariants>) {
	return <Loader2Icon role="status" aria-label="Loading" className={cn(spinnerVariants({ size }), className)} {...props} />;
}

export { Spinner, spinnerVariants };
