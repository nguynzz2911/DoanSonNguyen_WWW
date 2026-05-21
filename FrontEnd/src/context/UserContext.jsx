// Enhanced UserContext.js
import React, { createContext, useState, useEffect } from "react";
import { loginContext as realLogin, logoutContext as realLogout } from "../services/LoginServices";
import { getRoleFromToken, isTokenExpired } from "../utils/jwtUtils";
import { useTranslation } from 'react-i18next';

const UserContext = createContext(null);

const UserProvider = ({ children }) => {
  const { t } = useTranslation();

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [loading, setLoading] = useState(true);

  // Login function - Using Real Authentication
  const login = async (credentials) => {
    try {
      const user = await realLogin(credentials);

      if (user) {
        localStorage.setItem("user", JSON.stringify(user));
        setUser(user);
        return user;
      } else {
        throw new Error("Đăng nhập thất bại");
      }
    } catch (err) {
      if (err.message) {
        throw new Error(err.message);
      } else {
        throw new Error("Đăng nhập thất bại, vui lòng thử lại sau");
      }
    }
  };

  // Get user role from JWT token
  const getUserRole = () => {
    if (!user) return null;

    console.log("User object in getUserRole:", user);

    // First try to get role from user object (which comes from JWT)
    let roleValue = user?.role;
    console.log("Role from user object:", roleValue);

    // If not in user object, try to get from token
    if (!roleValue) {
      const token = localStorage.getItem('authToken');
      if (token) {
        roleValue = getRoleFromToken(token);
        console.log("Role from JWT token:", roleValue);
      }
    }

    // Return role in lowercase for consistent comparison
    return roleValue ? String(roleValue).toLowerCase() : null;
  };

  const isAdmin = () => getUserRole() === "admin";
  const isCustomerService = () => getUserRole() === "customer_service";
  const isCustomer = () => getUserRole() === "customer";
  const isGuest = () => getUserRole() === "guest";

  // Logout function - Using Real Authentication
  const logout = async () => {
    try {
      await realLogout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear user state and local storage
      setUser(null);
      localStorage.removeItem('user');
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
    }
  };

  // Check authentication on mount - Using Real Authentication
  useEffect(() => {
    const checkAuth = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("authToken");
        const savedUser = localStorage.getItem("user");

        console.log("=== USERCONTEXT DEBUG ===");
        console.log("Token exists:", !!token);
        console.log("Saved user exists:", !!savedUser);

        if (token) {
          // Special-case for OAuth2 flow using local marker token 'google'
          if (token === 'google') {
            if (savedUser) {
              const parsedUser = JSON.parse(savedUser);
              setUser(parsedUser);
            } else {
              setUser(null);
            }
          } else if (isTokenExpired(token)) {
            console.log("Token is expired, clearing auth data");
            setUser(null);
            localStorage.removeItem("authToken");
            localStorage.removeItem("refreshToken");
            localStorage.removeItem("user");
          } else if (savedUser) {
            // Parse saved user from localStorage
            const parsedUser = JSON.parse(savedUser);
            console.log("Parsed user:", parsedUser);

            // Verify role from token matches saved user
            const roleFromToken = getRoleFromToken(token);
            if (roleFromToken && parsedUser.role !== roleFromToken) {
              console.log("Role mismatch, updating user role from token");
              parsedUser.role = roleFromToken;
              localStorage.setItem("user", JSON.stringify(parsedUser));
            }

            setUser(parsedUser);
          } else {
            console.log("Token exists but no saved user, clearing token");
            setUser(null);
            localStorage.removeItem("authToken");
            localStorage.removeItem("refreshToken");
          }
        } else {
          console.log("No token found, setting user to null");
          setUser(null);
        }
      } catch (error) {
        console.error("Auto-login error:", error);
        setUser(null);
        localStorage.removeItem("authToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, []);

  // Update user function
  const updateUser = (updatedUserData) => {
    const updatedUser = { ...user, ...updatedUserData };
    setUser(updatedUser);
    localStorage.setItem("user", JSON.stringify(updatedUser));
  };

  return (
    <UserContext.Provider value={{
      user,
      login,
      logout,
      loading,
      getUserRole,
      isAdmin,
      isCustomerService,
      isCustomer,
      isGuest,
      updateUser
    }}>
      {children}
    </UserContext.Provider>
  );
};

export { UserContext, UserProvider };
// Updated: 2025-10-12T16:06:31.045Z

// Updated: 2025-10-12T16:09:08.038Z
