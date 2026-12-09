"use client";

import React, { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Briefcase } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { projectService, Project } from "@/services/api/project.service";
import { ApiResponse } from "@/types/api.types";
import { toast } from "sonner";

const getErrorMessage = (err: any) => {
  if (err.response?.data?.errors) {
    return Object.values(err.response.data.errors).flat().join(", ");
  }
  return err.response?.data?.message || err.message || "An unexpected error occurred. Please try again.";
};

const projectSchema = z.object({
  projectName: z.string().trim().min(2, "Project name is required."),
  projectColor: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, "Please select a valid color."),
});

type ProjectFormValues = z.infer<typeof projectSchema>;

interface ProjectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId: number;
  editingProject?: Project | null;
  onSuccess?: (project: Project) => void;
}

export function ProjectFormModal({
  isOpen,
  onClose,
  companyId,
  editingProject = null,
  onSuccess,
}: ProjectFormModalProps) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      projectName: "",
      projectColor: "#3B82F6",
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        projectName: editingProject?.projectName || "",
        projectColor: editingProject?.projectColor || "#3B82F6",
      });
    }
  }, [isOpen, editingProject, reset]);

  const selectedColor = watch("projectColor");

  const mutation = useMutation({
    mutationFn: (data: ProjectFormValues) => {
      const payload = {
        ...data,
        projectName: data.projectName.trim(),
      };
      return editingProject
        ? projectService.update({ ...editingProject, ...payload })
        : projectService.save({ ...payload, companyId });
    },
    onSuccess: (res) => {
      const savedProject: Project | undefined = res?.data;

      if (savedProject?.projectId) {
        queryClient.setQueryData<ApiResponse<Project[]>>(["projects", companyId], (old) => {
          if (!old?.data) return old;
          const exists = old.data.some((p) => p.projectId === savedProject.projectId);
          if (exists) {
            return {
              ...old,
              data: old.data.map((p) => (p.projectId === savedProject.projectId ? savedProject : p)),
            };
          }
          return { ...old, data: [...old.data, savedProject] };
        });
      }

      queryClient.invalidateQueries({ queryKey: ["projects", companyId] });
      queryClient.invalidateQueries({ queryKey: ["projectsList", companyId] });

      toast.success(
        res.message || (editingProject ? "Project updated successfully." : "Project created successfully.")
      );
      if (savedProject && onSuccess) {
        onSuccess(savedProject);
      }
      reset();
      onClose();
    },
    onError: (err: any) => {
      const msg = getErrorMessage(err);
      if (msg.toLowerCase().includes("name") || msg.toLowerCase().includes("already exists")) {
        setError("projectName", { type: "server", message: msg });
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
      title={editingProject ? "Update Project" : "Create New Project"}
      size="lg"
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" isLoading={mutation.isPending}>
            {editingProject ? "Update Project" : "Create Project"}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={handleFormSubmit} className="space-y-6">
        <Input
          {...register("projectName")}
          label="Project Name"
          placeholder="e.g., Marketing Campaign 2026"
          error={errors.projectName?.message}
          icon={<Briefcase className="w-4 h-4" />}
          required
          autoFocus
        />

        <div className="space-y-3">
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">
            Project Color Theme
          </label>
          <div className="flex items-center gap-4 bg-gray-50 border border-gray-100 p-4 rounded-xl">
            <div className="relative w-12 h-12 rounded-lg overflow-hidden border-4 border-white shadow-sm">
              <input
                type="color"
                {...register("projectColor")}
                className="absolute inset-0 w-[200%] h-[200%] -translate-x-1/4 -translate-y-1/4 cursor-pointer"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-gray-700 font-mono tracking-wider">
                {selectedColor?.toUpperCase()}
              </span>
              <span className="text-[10px] text-gray-400 font-medium">
                Click square to customize project branding
              </span>
            </div>
          </div>
          {errors.projectColor && <p className="text-xs text-red-500 mt-1">{errors.projectColor.message}</p>}
        </div>
      </form>
    </Modal>
  );
}
