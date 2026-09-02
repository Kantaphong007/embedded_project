import React from 'react';
import { X, RefreshCw } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmText = 'ยืนยัน',
  cancelText = 'ยกเลิก',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-[#142116]/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="sage-panel p-6 max-w-md w-full rounded-[28px] space-y-4 border border-[#d5ded3] shadow-2xl bg-white text-center relative animate-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          onClick={onCancel}
          disabled={loading}
          className="absolute right-4 top-4 btn-circle !w-7 !h-7"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Text */}
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-[#142116] tracking-tight">{title}</h3>
          <p className="text-xs text-[#586759] leading-relaxed">{description}</p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="btn-secondary w-full !py-2.5 !px-0 text-center !text-xs"
          >
            {cancelText}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`w-full !py-2.5 !px-0 text-center !text-xs font-bold rounded-full transition-all flex items-center justify-center gap-1.5 text-white ${
              variant === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700 border border-rose-700'
                : 'btn-primary'
            }`}
          >
            {loading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>กำลังทำรายการ...</span>
              </>
            ) : (
              confirmText
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
