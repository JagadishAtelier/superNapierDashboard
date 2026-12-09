import api from "./authApi";

export const fetchUserProfile = () => api.get("/auth/profile");

export const updateUserProfile = (profileData) =>
  api.put("/auth/profile", profileData);

export const changeUserPassword = (currentPassword, newPassword) =>
  api.put("/auth/password", { currentPassword, newPassword });
