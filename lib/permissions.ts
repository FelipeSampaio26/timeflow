export type PanelRole = "super_admin" | "tenant_admin" | "barber";

export type SessionUser = {
    userId: string;
    tenantId: string;
    role: PanelRole;
};

export function isSuperAdmin(user: SessionUser | null) {
    return user?.role === "super_admin";
}

export function isTenantAdmin(user: SessionUser | null) {
    return user?.role === "tenant_admin";
}

export function isBarber(user: SessionUser | null) {
    return user?.role === "barber";
}

export function hasSomeRole(
    user: SessionUser | null,
    roles: PanelRole[]
) {
    if (!user) return false;
    return roles.includes(user.role);
}

export function canAccessAdmin(user: SessionUser | null) {
    return isSuperAdmin(user);
}

export function canAccessTenantPanel(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin", "barber"]);
}

export function canAccessFinancial(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin"]);
}

export function canAccessCommissionSettings(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin"]);
}

export function canManageTeam(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin"]);
}

export function canManageServices(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin"]);
}

export function canManageProducts(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin"]);
}

export function canUsePresentialSales(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin", "barber"]);
}

export function canViewCommissionReport(user: SessionUser | null) {
    return hasSomeRole(user, ["super_admin", "tenant_admin", "barber"]);
}