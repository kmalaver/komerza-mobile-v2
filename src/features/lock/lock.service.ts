import { api } from "@/shared/api/api-client";

/**
 * Online-only password change; the user waits. The server updates the device
 * row, and the new password works for unlock once it syncs down (AUTH-27).
 */
export interface LockService {
  /** AUTH-23: only the new password is sent. */
  changePassword(newPassword: string): Promise<void>;
}

export const lockService: LockService = {
  async changePassword(newPassword) {
    await api.post("/devices/change-password", { new_password: newPassword });
  },
};
