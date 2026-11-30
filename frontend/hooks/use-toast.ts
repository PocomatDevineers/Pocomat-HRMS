export interface ToastProps {
  title?: string;
  description?: string;
  variant?: "default" | "destructive";
}

export function useToast() {
  const toast = (props: ToastProps) => {
    // Simple console-based toast for now
    // In production, integrate with a proper toast library
    const message = `${props.title || ""}${props.title && props.description ? ": " : ""}${props.description || ""}`;
    if (props.variant === "destructive") {
      console.error(message);
    } else {
      console.log(message);
    }
    return { id: Date.now().toString(), dismiss: () => {} };
  };

  return {
    toast,
    toasts: [],
    dismiss: () => {},
  };
}

export const toast = (props: ToastProps) => {
  const message = `${props.title || ""}${props.title && props.description ? ": " : ""}${props.description || ""}`;
  if (props.variant === "destructive") {
    console.error(message);
  } else {
    console.log(message);
  }
};
