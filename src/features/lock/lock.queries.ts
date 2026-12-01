import { useMutation } from "@tanstack/react-query";

import { lockRepository } from "./lock.repository";

/** Checks the unlock password locally; resolves to whether it matched. */
export function useVerifyPassword() {
  return useMutation({
    mutationFn: (password: string) => lockRepository.verifyPassword(password),
  });
}
