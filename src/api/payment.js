import api from "./authApi";

const BASE_PATH = "/payment";

// ✅ Get all payments (authenticated admin, optional pagination/date params)
export const getPayments = async (params = {}) => {
  const res = await api.get(`${BASE_PATH}/list`, { params });
  return res.data;
};

// ✅ Refund a payment (authenticated admin, also syncs linked order)
export const refundPayment = async (paymentId, orderId = null) => {
  const res = await api.post(`${BASE_PATH}/refund`, {
    payment_id: paymentId,
    ...(orderId ? { order_id: orderId } : {}),
  });
  return res.data;
};

// ✅ Get Razorpay settlements (optionally by date range, authenticated admin)
export const getSettlements = async (from, to) => {
  const res = await api.get(`${BASE_PATH}/settlements`, {
    params: { from, to },
  });
  return res.data;
};

// ✅ Reconcile unpaid orders against Razorpay captured/authorized payments
export const syncPayments = async () => {
  const res = await api.post(`${BASE_PATH}/sync`);
  return res.data;
};
