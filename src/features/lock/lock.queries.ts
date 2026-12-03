import { useMutation } from "@tanstack/react-query";

import { lockRepository } from "./lock.repository";
import { lockService } from "./lock.service";

/** Checks the unlock password locally; resolves to whether it matched. */
export function useVerifyPassword() {
  return useMutation({
    mutationFn: (password: string) => lockRepository.verifyPassword(password),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (newPassword: string) => lockService.changePassword(newPassword),
    networkMode: "online",
  });
}
