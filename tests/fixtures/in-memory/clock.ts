import { Clock } from "@/ports/clock";
export class FixedClock implements Clock {
  constructor(private iso: string) {}
  now() { return new Date(this.iso); }
  today() { return this.iso.slice(0, 10); }
  set(iso: string) { this.iso = iso; }
}
