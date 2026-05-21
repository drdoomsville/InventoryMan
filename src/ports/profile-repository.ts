export interface Profile { userId: string; fullName: string; role: "owner" | "lead" | "staff"; pinHash: string | null; active: boolean; }
export interface ProfileRepository {
  findByUserId(userId: string): Promise<Profile | null>;
  findByPin(pinPlaintext: string): Promise<Profile | null>;
  list(): Promise<Profile[]>;
  save(p: Profile): Promise<void>;
}
