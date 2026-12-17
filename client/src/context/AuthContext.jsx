import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("kroya_user"));
    } catch {
      return null;
    }
  });

  const signIn = ({ token, user: nextUser }) => {
    localStorage.setItem("kroya_token", token);
    localStorage.setItem("kroya_user", JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const signOut = () => {
    localStorage.removeItem("kroya_token");
    localStorage.removeItem("kroya_user");
    setUser(null);
  };

  const updateUser = (nextUser) => {
    localStorage.setItem("kroya_user", JSON.stringify(nextUser));
    setUser(nextUser);
  };

  return (
    <AuthContext.Provider value={{ user, signIn, signOut, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);