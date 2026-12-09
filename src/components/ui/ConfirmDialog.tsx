"use client";

import React, { useEffect, useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Trash2 } from "lucide-react";
import { cn } from "@/utils/cn";
import { useConfirmStore } from "@/store/useConfirmStore";
import { Button } from "./Button";

export const ConfirmDialog = () => {
  const { isOpen, options, close } = useConfirmStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleConfirm = useCallback(() => {
    if (options?.onConfirm) options.onConfirm();
    close();
  }, [options, close]);

  const handleCancel = useCallback(() => {
    if (options?.onCancel) options.onCancel();
    close();
  }, [options, close]);

  useEffect(() => {
    if (!isOpen) return;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      // ESC closes/cancels
      if (e.key === "Escape" || e.key === "Esc" || e.keyCode === 27) {
        e.stopPropagation();
        e.preventDefault();
        handleCancel();
        return;
      }

      // ENTER confirms
      if (e.key === "Enter" || e.keyCode === 13) {
        e.stopPropagation();
        e.preventDefault();
        handleConfirm();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, handleCancel, handleConfirm]);

  if (!isOpen || !options || !mounted) return null;

  const isDanger = options.variant === "danger";

  return createPortal(
    <div className="fixed inset-0 !mt-0 z-[200] flex items-center justify-center p-3 sm:p-4">
      <div 
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={handleCancel}
      />
      <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="p-4 sm:p-6">
          <div className="flex flex-col items-center text-center gap-3 sm:gap-4">
            <div className={cn(
              "w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shrink-0",
              isDanger ? "bg-red-50 text-red-500" : "bg-blue-50 text-blue-500"
            )}>
              {isDanger ? <Trash2 className="w-6 h-6 sm:w-7 sm:h-7" /> : <AlertCircle className="w-6 h-6 sm:w-7 sm:h-7" />}
            </div>
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-bold text-gray-900 tracking-tight">
                {options.title}
              </h3>
              <p className="text-xs sm:text-sm text-gray-500 font-medium leading-relaxed">
                {options.message}
              </p>
            </div>
          </div>

          <div className="mt-6 sm:mt-8 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-3 pt-4 border-t border-gray-50">
            <Button 
              variant="outline" 
              onClick={handleCancel}
              className="flex-1"
            >
              {options.cancelText || "Cancel"}
            </Button>
            <Button 
              autoFocus
              variant={isDanger ? "danger" : "primary"}
              onClick={handleConfirm}
              className="flex-1 shadow-sm"
            >
              {options.confirmText || (isDanger ? "Delete" : "Confirm")}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
