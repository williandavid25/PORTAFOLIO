/**
 * Correo del único administrador. No es secreto: la seguridad real la ponen la contraseña
 * de Supabase y la tabla pf_admins (RLS). La variable ADMIN_EMAIL, si existe, tiene prioridad.
 */
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "willian123daf@gmail.com").trim().toLowerCase();
