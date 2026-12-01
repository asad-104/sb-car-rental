"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Notice, Sheet } from "@sb/ui";
import { createClient } from "@/lib/supabase/client";

/** Cancel asks once in a sheet (it cannot be undone), then cancels through the database's own rules. */
export function CancelButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("cancel_booking", { p_booking_id: bookingId });
    setBusy(false);
    if (error) return setError(["22023", "P0002"].includes(error.code ?? "") ? error.message : "The booking was not cancelled. Check the connection and try again.");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="destructive" size="lg" onClick={() => setOpen(true)}>
        Cancel this booking
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Cancel this booking?" detents={["medium"]}>
        <div className="flex flex-col gap-4 pt-2">
          <p className="text-(length:--t-body) text-ink-2">It is free, and the car goes back on sale straight away. This cannot be undone.</p>
          {error && <Notice>{error}</Notice>}
          <Button variant="destructive" size="lg" onClick={cancel} loading={busy}>
            Cancel the booking
          </Button>
          <Button variant="plain" onClick={() => setOpen(false)}>
            Keep it
          </Button>
        </div>
      </Sheet>
    </>
  );
}
