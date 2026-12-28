import { redirect } from "next/navigation";

// The calendar and the bookings list are one page now. Old links, and alerts
// already on somebody's phone, still point here.
export default function CalendarPage() {
  redirect("/dashboard/bookings");
}
