import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

// Light theme only (Organic has no dark mode), so no next-themes.
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    className="toaster group"
    icons={{
      success: <CircleCheckIcon className="size-4 text-sage-700" strokeWidth={2.75} />,
      info: <InfoIcon className="size-4" strokeWidth={2.75} />,
      warning: <TriangleAlertIcon className="size-4 text-terracotta-700" strokeWidth={2.75} />,
      error: <OctagonXIcon className="size-4 text-destructive" strokeWidth={2.75} />,
      loading: <Loader2Icon className="size-4 animate-spin" strokeWidth={2.75} />,
    }}
    toastOptions={{ classNames: { toast: "!rounded-3xl !font-sans !shadow-soft-lg" } }}
    style={
      {
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--border)",
        "--border-radius": "1.5rem",
      } as React.CSSProperties
    }
    {...props}
  />
)

export { Toaster }
