import { Badge } from "@/components/ui/badge";
import type { ProposalStatus } from "@/types/proposal";
import { CheckCircle2, Clock, XCircle, Ban } from "lucide-react";

interface Props {
  status: ProposalStatus;
  className?: string;
}

export function ProposalStatusBadge({ status, className = "" }: Props) {
  const config: Record<
    ProposalStatus,
    { label: string; variant: "default" | "secondary" | "outline" | "destructive"; icon: React.ReactNode }
  > = {
    pending: {
      label: "Pending Review",
      variant: "outline",
      icon: <Clock className="mr-1 h-3 w-3" />,
    },
    approved: {
      label: "Approved",
      variant: "secondary",
      icon: <CheckCircle2 className="mr-1 h-3 w-3" />,
    },
    rejected: {
      label: "Rejected",
      variant: "destructive",
      icon: <XCircle className="mr-1 h-3 w-3" />,
    },
    withdrawn: {
      label: "Withdrawn",
      variant: "outline",
      icon: <Ban className="mr-1 h-3 w-3" />,
    },
  };

  const { label, variant, icon } = config[status];

  return (
    <Badge variant={variant} className={`inline-flex items-center ${className}`}>
      {icon}
      {label}
    </Badge>
  );
}
