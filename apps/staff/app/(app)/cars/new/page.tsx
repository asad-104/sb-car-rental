import { createClient } from "@/lib/supabase/server";
import { AddCarWizard, type PriceHint } from "./wizard";

export default async function NewCarPage() {
  // Prices of cars already in the fleet, so a second Myvi is prefilled with the first one's prices.
  const supabase = await createClient();
  const { data } = await supabase
    .from("cars")
    .select("make, model, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen")
    .eq("is_active", true);

  const hints: Record<string, PriceHint> = {};
  for (const c of data ?? []) {
    hints[`${c.make} ${c.model}`.toLowerCase()] ??= {
      rate: c.daily_rate_sen,
      deposit: c.security_deposit_sen,
      lateFee: c.late_fee_per_hour_sen,
    };
  }
  return <AddCarWizard hints={hints} />;
}
