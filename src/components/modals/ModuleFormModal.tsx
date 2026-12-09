"use client";

import React, { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Layers, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { moduleService, Module } from "@/services/api/module.service";
import { ApiResponse } from "@/types/api.types";
import { toast } from "sonner";

const getErrorMessage = (err: any) => {
  if (err.response?.data?.errors) {
    return Object.values(err.response.data.errors).flat().join(", ");
  }
  return err.response?.data?.message || err.message || "An unexpected error occurred. Please try again.";
};

const moduleSchema = z.object({
  moduleName: z.string().trim().min(2, "Module name is required."),
  parentModuleId: z.string().optional().or(z.literal("")),
});

type ModuleFormValues = z.infer<typeof moduleSchema>;

interface ModuleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId: number;
  modules: Module[];
  editingModule?: Module | null;
  contextProjectName?: string | null;
  onSuccess?: (mod: Module) => void;
}

export function ModuleFormModal({
  isOpen,
  onClose,
  companyId,
  modules,
  editingModule = null,
  contextProjectName = null,
  onSuccess,
}: ModuleFormModalProps) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ModuleFormValues>({
    resolver: zodResolver(moduleSchema),
    defaultValues: {
      moduleName: "",
      parentModuleId: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        moduleName: editingModule?.moduleName || "",
        parentModuleId: editingModule?.parentModuleId?.toString() || "",
      });
    }
  }, [isOpen, editingModule, reset]);

  const mutation = useMutation({
    mutationFn: (data: ModuleFormValues) => {
      const payload = {
        moduleName: data.moduleName.trim(),
        parentModuleId: data.parentModuleId ? Number(data.parentModuleId) : null,
      };
      return editingModule
        ? moduleService.update({ ...editingModule, ...payload })
        : moduleService.save({ ...payload, companyId });
    },
    onSuccess: (res) => {
      const savedModule: Module | undefined = res?.data;

      if (savedModule?.moduleId) {
        queryClient.setQueryData<ApiResponse<Module[]>>(["modules", companyId], (old) => {
          if (!old?.data) return old;
          const exists = old.data.some((m) => m.moduleId === savedModule.moduleId);
          if (exists) {
            return {
              ...old,
              data: old.data.map((m) => (m.moduleId === savedModule.moduleId ? savedModule : m)),
            };
          }
          return { ...old, data: [...old.data, savedModule] };
        });
      }

      queryClient.invalidateQueries({ queryKey: ["modules", companyId] });

      toast.success(
        res.message || (editingModule ? "Module updated successfully." : "Module created successfully.")
      );
      if (savedModule && onSuccess) {
        onSuccess(savedModule);
      }
      reset();
      onClose();
    },
    onError: (err: any) => {
      const msg = getErrorMessage(err);
      if (msg.toLowerCase().includes("name") || msg.toLowerCase().includes("already exists") || msg.toLowerCase().includes("module")) {
        setError("moduleName", { type: "server", message: msg });
      }
      toast.error(msg);
    },
  });

  const handleFormSubmit = handleSubmit((data) => {
    if (mutation.isPending) return;
    mutation.mutate(data);
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingModule ? "Update Module" : "Define New Module"}
      size="lg"
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="module-form" isLoading={mutation.isPending}>
            {editingModule ? "Update Module" : "Define Module"}
          </Button>
        </>
      }
    >
      <form id="module-form" onSubmit={handleFormSubmit} className="space-y-6">
        {contextProjectName && !editingModule && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-blue-50/70 border border-blue-100 rounded-xl text-xs">
            <div className="flex items-center gap-2 text-blue-700 font-semibold">
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span>Project Scope Context: {contextProjectName}</span>
            </div>
            <span className="text-[10px] text-blue-500 font-medium">Shared across projects</span>
          </div>
        )}

        <Input
          {...register("moduleName")}
          label="Module Name"
          placeholder="e.g., Auth, Payments, Inventory"
          error={errors.moduleName?.message}
          icon={<Layers className="w-4 h-4" />}
          required
          autoFocus
        />

        <Select
          {...register("parentModuleId")}
          label="Parent Module (Optional)"
          error={errors.parentModuleId?.message}
        >
          <option value="">None (Root Module)</option>
          {modules
            .filter((m) => m.moduleId !== editingModule?.moduleId)
            .map((m) => (
              <option key={m.moduleId} value={m.moduleId.toString()}>
                {m.moduleName}
              </option>
            ))}
        </Select>
      </form>
    </Modal>
  );
}
