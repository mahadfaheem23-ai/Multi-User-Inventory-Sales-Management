import React from 'react';
import { Button } from './Button';
import { PackageOpen } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode | React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionText?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionText,
  actionLabel,
  onAction,
}) => {
  const effectiveAction = actionLabel || actionText;

  const renderIcon = () => {
    if (!icon) {
      return <PackageOpen className="w-6 h-6" />;
    }
    if (React.isValidElement(icon)) {
      return icon;
    }
    const IconComp = icon as any;
    if (typeof IconComp === 'function' || (typeof IconComp === 'object' && IconComp && '$$typeof' in IconComp)) {
      return <IconComp className="w-6 h-6" />;
    }
    return <PackageOpen className="w-6 h-6" />;
  };

  return (
    <div className="py-12 px-4 text-center max-w-sm mx-auto flex flex-col items-center">
      <div className="w-12 h-12 rounded-full bg-cyan-100/50 text-teal flex items-center justify-center mb-3">
        {renderIcon()}
      </div>
      <h4 className="text-base font-semibold text-navy mb-1">{title}</h4>
      <p className="text-xs text-gray-500 mb-5 leading-relaxed">{description}</p>
      {effectiveAction && onAction && (
        <Button onClick={onAction} size="sm">
          {effectiveAction}
        </Button>
      )}
    </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => {
  return <div className={`animate-pulse bg-slate-200 rounded ${className}`} />;
};
