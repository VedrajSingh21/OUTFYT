import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { api, type User } from "@/lib/api";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      // The loopback-only demo has no real authentication.
      localStorage.removeItem("stylesync_token");

      const { user: u } = await api.user.profile();
      setUser(u);
      localStorage.removeItem("stylesync_user");
    } catch {
      const fallbackUser: User = {
        id: "demo_user",
        email: "demo@example.invalid",
        name: "Local Stylist",
      };
      setUser(fallbackUser);
    }
  }, []);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const logout = () => {
    // No-op for demo user mode
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, logout, refreshUser, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
