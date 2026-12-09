"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Briefcase,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ProjectFormModal } from "@/components/modals/ProjectFormModal";
import { projectService, Project } from "@/services/api/project.service";
import { useAuthStore } from "@/store/useAuthStore";
import { usePagePermissions } from "@/hooks/usePagePermissions";
import { useConfirmStore } from "@/store/useConfirmStore";
import { toast } from "sonner";

const getErrorMessage = (err: any) => {
    if (err.response?.data?.errors) {
        return Object.values(err.response.data.errors).flat().join(", ");
    }
    return err.response?.data?.message || err.message || "An unexpected error occurred. Please try again.";
};

export default function ProjectMasterPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const companyId = user?.companyId || 1;

  const { canCreate, canEdit, canDelete } = usePagePermissions("projectmaster");
  const confirm = useConfirmStore((state) => state.confirm);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ["projects", companyId],
    queryFn: () => projectService.list(companyId),
    select: (res) => res.data || [],
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => projectService.delete(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["projects", companyId] });
      queryClient.invalidateQueries({ queryKey: ["projectsList", companyId] });
      toast.success(res.message || "Project deleted successfully.");
    },
    onError: (err: any) => {
        toast.error(getErrorMessage(err));
    }
  });

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    setIsModalOpen(true);
  };

  const handleOpenAdd = () => {
    setEditingProject(null);
    setIsModalOpen(true);
  };


  const filteredProjects = projects.filter(p =>
    p.projectName.toLowerCase().includes(searchTerm.toLowerCase()) &&
    p.projectName.trim().toLowerCase() !== "work"
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-2.5 sm:gap-3">
            <Briefcase className="w-8 h-8 text-primary" />
            Project Management
          </h1>
          <p className="text-gray-500 mt-1 font-medium">Coordinate and track all organizational projects.</p>
        </div>

        {canCreate && (
          <Button onClick={handleOpenAdd} className="gap-2 px-6 shadow-xl shadow-primary/20 w-full sm:w-auto justify-center">
            <Plus className="w-5 h-5" />
            Create New Project
          </Button>
        )}
      </div>

      <div className="flex items-center gap-4 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search projects by name..."
            className="w-full bg-gray-50 border-none rounded-xl py-2.5 pl-10 pr-4 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {[1, 2, 3].map(i => <div key={i} className="h-48 bg-gray-100 animate-pulse rounded-2xl"></div>)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => (
            <div key={project.projectId} className="glass-card p-4 sm:p-6 group hover:translate-y-[-4px] transition-all duration-300">
              <div className="flex items-start justify-between mb-6">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-lg ring-4 ring-white"
                  style={{ backgroundColor: project.projectColor || "#3B82F6" }}
                >
                  {project.projectName[0].toUpperCase()}
                </div>
                {(canEdit || canDelete) && (
                  <div className="flex items-center gap-1 opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity">
                    {canEdit && (
                      <button onClick={() => handleEdit(project)} className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-primary transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => {
                        confirm({
                          title: "Delete Project?",
                          message: `Are you sure you want to delete ${project.projectName}? This action cannot be undone.`,
                          confirmText: "Delete",
                          cancelText: "Cancel",
                          variant: "danger",
                          onConfirm: () => deleteMutation.mutate(project.projectId)
                        });
                      }} className="p-2 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-500 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <h3 className="text-xl font-bold text-gray-900 mb-6 truncate">{project.projectName}</h3>

            </div>
          ))}
        </div>
      )}

      {/* Project Modal */}
      <ProjectFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingProject(null);
        }}
        companyId={companyId}
        editingProject={editingProject}
      />
    </div>
  );
}
