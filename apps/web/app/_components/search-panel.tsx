"use client";

import { useState } from "react";
import { Button, TextField } from "@sb/ui";

/**
 * The search itself: pick-up and return, then the free cars. Sends a plain GET to /cars so it also works
 * before the page's JavaScript has loaded. Checks the dates in plain words before sending. The server passes
 * tomorrow and the day after (Malaysia time) as the starting dates.
 */
export function SearchPanel({ pickupDate, returnDate }: { pickupDate: string; returnDate: string }) {
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      action="/cars"
      method="get"
      onSubmit={(e) => {
        const f = new FormData(e.currentTarget);
        const a = `${f.get("pickup_date")}T${f.get("pickup_time")}`;
        const b = `${f.get("return_date")}T${f.get("return_time")}`;
        if (!f.get("pickup_date") || !f.get("return_date")) {
          e.preventDefault();
          setError("Choose a pick-up and a return date.");
        } else if (b <= a) {
          e.preventDefault();
          setError("The return must be after the pick-up.");
        } else setError(null);
      }}
      className="grid grid-cols-2 gap-3"
    >
      <TextField label="Pick-up date" name="pickup_date" type="date" defaultValue={pickupDate} required />
      <TextField label="Pick-up time" name="pickup_time" type="time" step={900} defaultValue="10:00" required />
      <TextField label="Return date" name="return_date" type="date" defaultValue={returnDate} required />
      <TextField label="Return time" name="return_time" type="time" step={900} defaultValue="10:00" required />
      {error && (
        <p role="alert" className="col-span-2 text-(length:--t-footnote) text-st-red">
          {error}
        </p>
      )}
      <div className="col-span-2 flex flex-col gap-2 pt-1">
        <Button type="submit" size="lg">
          Find a car
        </Button>
        <p className="text-center text-(length:--t-footnote) text-ink-2">Malaysia time. Nothing is booked until you choose a car.</p>
      </div>
    </form>
  );
}
