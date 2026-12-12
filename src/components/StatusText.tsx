import { AlertCircle, CheckCircle2, Clock, MinusCircle, Activity } from 'lucide-react';

export function StatusText({ status }: { status: string }) {
  switch (status) {
    case 'Operational':
    case 'On Duty':
    case 'Completed':
    case 'active':
    case 'Discharged':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{status === 'active' ? 'Active' : status}</span>
        </span>
      );
    case 'Checked In':
    case 'In Progress':
    case 'On Call':
    case 'Outpatient':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 whitespace-nowrap">
          <Activity className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Scheduled':
    case 'At Capacity':
    case 'In Surgery':
    case 'Admitted':
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{status === 'pending' ? 'Pending' : status}</span>
        </span>
      );
    case 'Cancelled':
    case 'Maintenance':
    case 'Off Duty':
    case 'suspended':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
          {status === 'Off Duty' ? (
            <MinusCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{status === 'suspended' ? 'Suspended' : status}</span>
        </span>
      );
    default:
      return <span className="text-xs font-medium text-slate-700">{status}</span>;
  }
}
