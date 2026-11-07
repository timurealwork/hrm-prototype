"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { buttonVariants } from "./button"
import { cn } from "@/lib/cn"
import { useIsMobile } from "@/components/hrm/hooks/use-mobile"

const Toaster = ({ toastOptions, ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const mobile = useIsMobile()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          "--width": mobile ? "356px" : "640px",
        } as React.CSSProperties
      }
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: "Закрыть уведомление",
        ...toastOptions,
        classNames: {
          ...toastOptions?.classNames,
          // Sonner handles lifecycle and positioning; HRM base-luma supplies appearance.
          toast: cn("group/toast w-full gap-3 rounded-xl border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg focus-visible:ring-3 focus-visible:ring-ring/50", mobile ? "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start" : "flex items-center", toastOptions?.classNames?.toast),
          icon: cn("flex size-5 shrink-0 items-center justify-center group-data-[type=success]/toast:text-success group-data-[type=error]/toast:text-destructive group-data-[type=warning]/toast:text-warning", mobile && "col-start-1 row-start-1 mt-0.5", toastOptions?.classNames?.icon),
          content: cn("min-w-0 flex-1", mobile ? "col-start-2 row-start-1 space-y-1" : "flex flex-wrap items-center gap-x-2 gap-y-0.5", toastOptions?.classNames?.content),
          title: cn("font-medium leading-5", toastOptions?.classNames?.title),
          description: cn("text-xs leading-5 text-muted-foreground!", toastOptions?.classNames?.description),
          actionButton: cn(buttonVariants({ variant: "secondary", size: "default" }), mobile && "col-start-2 row-start-2 justify-self-start", toastOptions?.classNames?.actionButton),
          cancelButton: cn(buttonVariants({ variant: "outline", size: "default" }), mobile && "col-start-2 justify-self-start", toastOptions?.classNames?.cancelButton),
          closeButton: cn(buttonVariants({ variant: "ghost", size: "icon" }), "-mr-1 text-muted-foreground", mobile ? "col-start-3 row-start-1 -mt-1" : "order-last", toastOptions?.classNames?.closeButton),
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
