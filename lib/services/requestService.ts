import type { PackageType, VerificationRequest } from "../types";

export type NewRequest = Pick<
  VerificationRequest,
  "tenant_phone" | "landlord_phone" | "listing_link" | "location_text" | "town" | "package_type"
>;

export interface RequestServiceDependencies {
  createRequest(values: NewRequest & { fee_amount: number }, paid: boolean): Promise<VerificationRequest>;
  logNotification(requestId: string, message: string): Promise<void>;
}

function feeFor(packageType: PackageType): number {
  return packageType === "in_town" ? 500 : 800;
}

export async function submitRequest(
  values: NewRequest,
  dependencies: RequestServiceDependencies,
): Promise<{ trackingToken: string; fee: number }> {
  const fee = feeFor(values.package_type);
  const created = await dependencies.createRequest({ ...values, fee_amount: fee }, true);
  await dependencies.logNotification(created.id, `Payment simulated: KES ${fee}. Request ${created.id} is now in the queue.`);
  return { trackingToken: created.tracking_token, fee };
}
