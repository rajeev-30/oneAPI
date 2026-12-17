import { persistor, type AppDispatch } from "@/store";
import { clearAuth } from "@/store";

export async function clearLocalAuth(dispatch: AppDispatch): Promise<void> {
  dispatch(clearAuth());
  await persistor.purge();
}