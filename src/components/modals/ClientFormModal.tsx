"use client";

import React, { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { UserCircle2, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { clientService, Client } from "@/services/api/client.service";
import { ApiResponse } from "@/types/api.types";
import { toast } from "sonner";

const getErrorMessage = (err: any) => {
  if (err.response?.data?.errors) {
    return Object.values(err.response.data.errors).flat().join(", ");
  }
  return err.response?.data?.message || err.message || "An unexpected error occurred. Please try again.";
};

const clientSchema = z.object({
  clientName: z.string().trim().min(2, "Client name is required (minimum 2 characters)."),
  clientShortCode: z.string().trim().min(1, "Client short code is required."),
});

type ClientFormValues = z.infer<typeof clientSchema>;

interface ClientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId: number;
  editingClient?: Client | null;
  onSuccess?: (client: Client) => void;
}

export function ClientFormModal({
  isOpen,
  onClose,
  companyId,
  editingClient = null,
  onSuccess,
}: ClientFormModalProps) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      clientName: "",
      clientShortCode: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        clientName: editingClient?.clientName || "",
        clientShortCode: editingClient?.clientShortCode || "",
      });
    }
  }, [isOpen, editingClient, reset]);

  const mutation = useMutation({
    mutationFn: (data: ClientFormValues) => {
      const payload = {
        clientName: data.clientName.trim(),
        clientShortCode: data.clientShortCode.trim(),
      };
      return editingClient
        ? clientService.update({ ...editingClient, ...payload })
        : clientService.save({ ...payload, companyId });
    },
    onSuccess: (res) => {
      const savedClient: Client | undefined = res?.data;

      if (savedClient?.clientId) {
        const updateCache = (old: ApiResponse<Client[]> | undefined) => {
          if (!old?.data) return old;
          const exists = old.data.some((c) => c.clientId === savedClient.clientId);
          if (exists) {
            return {
              ...old,
              data: old.data.map((c) => (c.clientId === savedClient.clientId ? savedClient : c)),
            };
          }
          return { ...old, data: [...old.data, savedClient] };
        };

        queryClient.setQueryData<ApiResponse<Client[]>>(["clients", companyId], updateCache);
        queryClient.setQueryData<ApiResponse<Client[]>>(["clientsList", companyId], updateCache);
      }

      queryClient.invalidateQueries({ queryKey: ["clients", companyId] });
      queryClient.invalidateQueries({ queryKey: ["clientsList", companyId] });

      toast.success(
        res.message || (editingClient ? "Client updated successfully." : "Client created successfully.")
      );
      if (savedClient && onSuccess) {
        onSuccess(savedClient);
      }
      reset();
      onClose();
    },
    onError: (err: any) => {
      const msg = getErrorMessage(err);
      const lower = msg.toLowerCase();
      if (lower.includes("short code")) {
        setError("clientShortCode", { type: "server", message: msg });
      } else if (lower.includes("name") || lower.includes("already exists")) {
        setError("clientName", { type: "server", message: msg });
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
      title={editingClient ? "Update Client" : "Register New Client"}
      size="lg"
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="client-form" isLoading={mutation.isPending}>
            {editingClient ? "Update Client" : "Register Client"}
          </Button>
        </>
      }
    >
      <form id="client-form" onSubmit={handleFormSubmit} className="space-y-6">
        <Input
          {...register("clientName")}
          label="Client Name"
          placeholder="e.g., Acme Corporation"
          error={errors.clientName?.message}
          icon={<UserCircle2 className="w-4 h-4" />}
          required
          autoFocus
        />

        <Input
          {...register("clientShortCode")}
          label="Client Short Code"
          placeholder="e.g., ACME"
          error={errors.clientShortCode?.message}
          icon={<Fingerprint className="w-4 h-4" />}
          required
        />
      </form>
    </Modal>
  );
}
