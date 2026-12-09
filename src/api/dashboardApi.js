import api from "./authApi";

export const getDashboard = async (range = "30", signal = null, token = null) => {
  const config = {
    params: { range },
    ...(signal ? { signal } : {}),
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  };
  const res = await api.get("/dashboard", config);
  return res.data;
};

export const getDistributionMap = async (token = null) => {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  const res = await api.get("/dashboard/distribution-map", config);
  return res.data;
};

export default {
  getDashboard,
  getDistributionMap,
};
