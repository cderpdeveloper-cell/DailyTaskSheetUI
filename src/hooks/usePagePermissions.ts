import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/useAuthStore";
import { roleService } from "@/services/api/role.service";

/**
 * Returns the access-control flags (canView, canCreate, canEdit, canDelete) for a module
 * identified by its API controller name (e.g. "projectmaster", "modulemaster").
 * Dynamically reads the logged-in user's assigned permissions from the backend.
 * Tenant/Super Admin users receive full access; non-tenant users default to false until granted.
 */
export function usePagePermissions(controller: string) {
  const user = useAuthStore((state) => state.user);

  const roleId = useMemo(() => {
    if (!user) return 0;
    // @ts-ignore - Handle various API field naming conventions
    const id = user.roleId !== undefined && user.roleId !== null
      ? user.roleId
      // @ts-ignore
      : (user.RoleId ?? user.RoleMasterId ?? 0);
    return Number(id) || 0;
  }, [user]);

  const isTenant = !!user?.isTenant;

  const { data: permissionsMap, isLoading } = useQuery({
    queryKey: ["my-permissions", user?.employeeID, roleId, isTenant],
    queryFn: async () => {
      const res = await roleService.getMyPermissions();
      return res.data || {};
    },
    enabled: !!user && !isTenant,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  return useMemo(() => {
    if (!user) {
      return { canView: false, canCreate: false, canEdit: false, canDelete: false, isLoading: false };
    }

    if (isTenant) {
      return { canView: true, canCreate: true, canEdit: true, canDelete: true, isLoading: false };
    }

    const key = controller.trim().toLowerCase();
    const aliasKey = key === "dailytasksheet" ? "dallytasksheet" : key;
    const perm = permissionsMap?.[key] ?? permissionsMap?.[aliasKey];

    return {
      canView: perm?.view ?? false,
      canCreate: perm?.add ?? false,
      canEdit: perm?.edit ?? false,
      canDelete: perm?.delete ?? false,
      isLoading,
    };
  }, [user, isTenant, controller, permissionsMap, isLoading]);
}
