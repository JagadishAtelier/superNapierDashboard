import api from "./authApi";

const BASE_PATH = "/coupons";

// Get all coupons
export const getAllCoupons = async () => {
  const res = await api.get(BASE_PATH);
  return res.data;
};

// Get coupon by ID
export const getCouponById = async (couponId) => {
  const res = await api.get(`${BASE_PATH}/${couponId}`);
  return res.data;
};

// Create coupon
export const createCoupon = async (couponData) => {
  const res = await api.post(BASE_PATH, couponData);
  return res.data;
};

// Update coupon
export const updateCoupon = async (couponId, couponData) => {
  const res = await api.put(`${BASE_PATH}/${couponId}`, couponData);
  return res.data;
};

// Delete coupon
export const deleteCoupon = async (couponId) => {
  const res = await api.delete(`${BASE_PATH}/${couponId}`);
  return res.data;
};

// Verify coupon
export const verifyCoupon = async (couponCode) => {
  const res = await api.post(`${BASE_PATH}/verify`, {
    code: couponCode,
  });
  return res.data;
};
