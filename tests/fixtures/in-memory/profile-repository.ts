import { ProfileRepository, Profile } from "@/ports/profile-repository";
export class InMemoryProfileRepository implements ProfileRepository {
  private profiles = new Map<string, Profile>();
  async findByUserId(userId: string) { return this.profiles.get(userId) ?? null; }
  async findByPin(_pinPlaintext: string) {
    return null;
  }
  async list() { return [...this.profiles.values()]; }
  async save(p: Profile) { this.profiles.set(p.userId, p); }
}
