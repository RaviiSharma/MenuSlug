import { AlertTriangle } from "lucide-react";

interface FieldErrorProps {
  id: string;
  message: string;
}

export function FieldError({ id, message }: FieldErrorProps) {
  return (
    <p
      id={id}
      className="flex items-center gap-1.5 text-xs font-medium text-danger"
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}
