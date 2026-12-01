# Auth (local password / PIN)

## 1. Purpose
Unlocks a paired device for the field advisor with a 4-digit secret ("Contraseña" at login, "PIN de seguridad" in settings), verified offline against the locally synced device record. The advisor can change it from their profile. There is no background lock and no user logout in the legacy app.

## 2. Legacy files
- src/app/(main)/index.tsx (access screen: password part)
- src/utils/schema.ts (`linkSchema`)
- src/lib/queries/units.ts (`getDevice`)
- src/lib/powersync/schema.ts (`devices` table)
- src/app/(main)/(more)/change_pin.tsx
- src/components/ChangePin/CurrentPinForm.tsx
- src/components/ChangePin/NewPinForm.tsx
- src/hooks/useAuth.ts
- src/services/auth.ts (`changePin`)
- src/types/auth.d.ts (`DtoChangePin`)
- src/components/TextField/index.tsx (`InputPassword`)
- src/app/(main)/(more)/profile.tsx (entry point to change PIN)
- src/app/_layout.tsx (AppState usage: query focus only)
- src/constants/settings.tsx (dead logout)
- src/locales/{es,en,pt-BR}/home.json (`access.*`), settings.json (`changePin.*`), validation.json (`password.*`, `pin.*`)

## 3. Screens
### Access screen, password section (`/(main)` index)
The full screen layout and the cash gate are covered in home.md. This feature owns the password field and its submit.
- A masked password input with an eye toggle, number-pad keyboard and the placeholder "Escribe tu contraseña". Field errors show under the input.
- The "Ingresar" button. Pressing the keyboard submit also submits.
- Error: toast "Contraseña incorrecta".
- No loading indicator during submit.

### Change PIN (`/(main)/(more)/change_pin`)
- Header with a back arrow and the title "Modificar PIN de seguridad". Heading "Cambiar PIN de seguridad".
- Step 1: the hint text and a masked "PIN actual" input (number pad, max 4). Buttons: "Siguiente" (disabled until valid) and "Cancelar" (back).
- Step 2: the hint text, a masked "Nuevo PIN" input (placeholder "Crea un nuevo PIN (4 dígitos)") and a masked "Confirmar nuevo PIN" input. Buttons: "Actualizar PIN" (disabled until valid, spinner while pending) and "Cancelar" (back).
- Errors: inline validation messages, and toasts "El PIN actual es incorrecto", "El nuevo PIN no puede ser igual al actual", or the API message / "No se pudo actualizar el PIN. Intenta nuevamente.".

## 4. Flows
### F1 Unlock
1. After sync is ready, the stack opens `/(main)` index.
2. The user types the password. Validation runs on blur: required, exactly 4 characters.
3. On submit, the local `devices` row is read. If the password is not equal to `devices.password`, the error toast shows and the user stays.
4. If it matches, the cash gate runs (home.md F1). The outcome is either `router.replace('/(main)/(tabs)/home')` or a modal.

### F2 Change PIN
1. More → "Mi perfil" → "Modificar PIN de seguridad" pushes `/(main)/(more)/change_pin`.
2. Step 1: enter the current PIN (4 digits) and tap "Siguiente". It is compared to the local `devices.password`. A mismatch shows a toast. A match resets the step-2 form and moves to step 2.
3. Step 2: enter the new PIN and its confirmation (4 digits each, must be equal).
4. Submit: if new = current, a toast shows. Otherwise `POST /devices/change-password {new_password}` is sent.
5. On success, the new PIN is written to AsyncStorage `@device_password` (unused) and the screen calls `router.replace('/(main)/(more)/profile')`.
6. On error, a toast shows the API `msg` or the generic message.
7. "Cancelar" or back at any step calls `router.back()` and discards the input.

### F3 Lock and logout
- None. Once unlocked, the session lasts until the process dies (cold start shows the access screen again) or the open cash disappears (the tabs redirect to the access screen). There is no logout. Unpairing is server-driven (pairing.md F2).

## 5. Spec items
- AUTH-01: The login password is required. An empty value shows "La contraseña es requerida". (src/utils/schema.ts:18-20)
- AUTH-02: The login password must be exactly 4 characters: fewer shows the "min 4" message and more shows the "max 4" message. No digit check is applied. (src/utils/schema.ts:21-22)
- AUTH-03: Login validation runs on blur. (src/app/(main)/index.tsx:60-63)
- AUTH-04: The password input is masked by default, and the eye toggle switches between masked and visible. (src/components/TextField/index.tsx:124, 145-161)
- AUTH-05: The login password keyboard is a number pad, and the keyboard submit action triggers login. (src/app/(main)/index.tsx:184-188)
- AUTH-06: Login succeeds only when the entered value strictly equals `devices.password` of the single local device row. (src/app/(main)/index.tsx:67-68; src/lib/queries/units.ts:34-38)
- AUTH-07: With no local device row, any password is rejected with "Contraseña incorrecta". (src/app/(main)/index.tsx:67-69)
- AUTH-08: A wrong password shows the error toast and does not run the cash check. (src/app/(main)/index.tsx:69)
- AUTH-09: There is no limit on failed attempts and no delay between them. (src/app/(main)/index.tsx:66-69)
- AUTH-10: Password verification works fully offline (local DB only). (src/app/(main)/index.tsx:67)
- AUTH-11: After a correct password, the app proceeds to the cash gate (home HOME-05..HOME-10). (src/app/(main)/index.tsx:71-85)
- AUTH-12: The access screen is the initial `/(main)` route on every cold start, so the password is required after each process start. (src/app/(main)/_layout.tsx:41)
- AUTH-13: Moving the app to the background or foreground does not re-lock it. (src/app/_layout.tsx:38-42, 88-91)
- AUTH-14: When the open cash closes while the app is unlocked, the user returns to the access screen and must re-enter the password. (src/app/(main)/(tabs)/_layout.tsx:34-36)
- AUTH-15: Change PIN step 1 requires the current PIN to match `^\d{4}$`. Empty shows "El PIN actual es requerido". Otherwise the message is "Debe tener 4 dígitos". (src/app/(main)/(more)/change_pin.tsx:32-38)
- AUTH-16: The PIN inputs accept at most 4 characters and use the number pad. (src/components/ChangePin/CurrentPinForm.tsx:22-32; src/components/ChangePin/NewPinForm.tsx:25-46)
- AUTH-17: The change-PIN forms validate on every change and blur. "Siguiente" and "Actualizar PIN" stay disabled while their step is invalid. (src/app/(main)/(more)/change_pin.tsx:76-92, 159-173)
- AUTH-18: Step 1 advances only if the current PIN equals the local `devices.password`. Otherwise the toast "El PIN actual es incorrecto" shows and the user stays on step 1. (src/app/(main)/(more)/change_pin.tsx:99-110)
- AUTH-19: Entering step 2 clears both new-PIN fields. (src/app/(main)/(more)/change_pin.tsx:111-112)
- AUTH-20: The new PIN and its confirmation each must match `^\d{4}$`, with "required" messages when empty. (src/app/(main)/(more)/change_pin.tsx:42-50)
- AUTH-21: When the confirmation differs from the new PIN, the error "Los PIN no coinciden" shows on the confirmation field. (src/app/(main)/(more)/change_pin.tsx:51-54)
- AUTH-22: A new PIN equal to the current PIN is rejected client-side with the toast "El nuevo PIN no puede ser igual al actual", and no request is sent. (src/app/(main)/(more)/change_pin.tsx:118-121)
- AUTH-23: A valid change sends `POST /devices/change-password` with body `{new_password: "<4 digits>"}` and the device token header. (src/app/(main)/(more)/change_pin.tsx:123; src/services/auth.ts:12-14)
- AUTH-24: While the change request is pending, the submit button shows a spinner. (src/app/(main)/(more)/change_pin.tsx:171)
- AUTH-25: On a successful change, the screen is replaced by the profile screen, with no success message. (src/app/(main)/(more)/change_pin.tsx:124)
- AUTH-26: On a failed change, the toast shows the API `msg` if present, else "No se pudo actualizar el PIN. Intenta nuevamente.". The raw transport error is never shown. (src/app/(main)/(more)/change_pin.tsx:125-129)
- AUTH-27: After a successful change, login keeps validating against the local device row, so the new PIN works only once the server change syncs down. (src/hooks/useAuth.ts:12-16; src/app/(main)/index.tsx:67-68)
- AUTH-28: "Cancelar" and the back arrow leave change PIN from either step without saving. (src/app/(main)/(more)/change_pin.tsx:95-97, 165, 176)
- AUTH-29: Change PIN is reachable only from Profile → "Modificar PIN de seguridad". (src/app/(main)/(more)/profile.tsx:95-99)

## 6. Data
- Local tables: `devices` (`id`, `password` in plaintext, read-only on the device, synced from the server).
- API: `POST /devices/change-password` body `{new_password: string}`. Error body `{msg?: string}` (localized via Accept-Language).
- Query or mutation keys: one change-PIN mutation, with no cache invalidation.
- AsyncStorage: `@device_password` (written on change, never read).

## 7. Offline / connectivity behavior
- Unlock is fully offline.
- Change PIN requires the network. Offline, it fails with the generic toast. Even online, the effect on login depends on the sync round trip.

## 8. Native / Expo touchpoints
Number-pad keyboard, secure text entry, KeyboardAvoidingView (iOS padding, Android height), tap-outside dismisses the keyboard. No biometrics, no secure storage, no AppState lock.

## 9. Open questions
- Is the secret a "password" or a "PIN"? v2 should unify the terminology.
- Should v2 store or compare a hash (and stop syncing plaintext)? That needs a backend decision.
- Should v2 add attempt limits or lockout, and an auto-lock on background or inactivity (with a timeout value)?
- After a PIN change, should the device update its local verifier immediately (optimistically) so the new PIN works offline?
- Should there be a user logout (lock without unpairing)?
- Should login enforce digits only, like change PIN?
